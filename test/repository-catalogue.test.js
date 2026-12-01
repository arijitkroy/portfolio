import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFileStore } from '../server/local-catalogue-store.js'
import { createRepositoryHandler } from '../server/repository-catalogue.js'

function repo(id) {
  return {
    id,
    name: 'repo-' + id,
    description: 'Sample project',
    language: 'Python',
    topics: [],
    owner: { login: 'arijitkroy' },
    private: false,
    fork: id % 2 === 0,
    archived: id === 1,
  }
}

async function request(handler) {
  let payload
  await handler(
    { method: 'GET' },
    {
      setHeader() {},
      end(json) {
        payload = JSON.parse(json)
      },
    },
  )
  return payload
}

test('paginates public originals and forks, validates topic batches, and reuses a concurrent refresh', async (t) => {
  const pages = [],
    batches = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const endpoint = new URL(url)
    if (endpoint.hostname === 'api.github.com') {
      const page = Number(endpoint.searchParams.get('page'))
      pages.push(page)
      return Response.json(
        page === 1
          ? Array.from({ length: 100 }, (_, i) => repo(i + 1))
          : [repo(100), repo(101), { ...repo(102), private: true }],
      )
    }
    assert.equal(endpoint.href, 'https://openrouter.ai/api/v1/chat/completions')
    assert.equal(options.headers.Authorization, 'Bearer test-only')
    const body = JSON.parse(options.body)
    assert.equal(body.model, 'nvidia/nemotron-3-ultra-550b-a55b:free')
    assert.equal(body.temperature, 0)
    assert.equal(body.reasoning.effort, 'none')
    const metadata = JSON.parse(body.messages[1].content)
    batches.push(metadata.length)
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify(
              Object.fromEntries(
                metadata.map((item) => [item.id, 'Developer tools']),
              ),
            ),
          },
        },
      ],
    })
  })
  const handle = createRepositoryHandler({
    apiKey: 'test-only',
  })
  const [a, b] = await Promise.all([request(handle), request(handle)])
  assert.deepEqual(a, b)
  assert.equal(a.repositories.length, 101)
  assert.equal(a.repositories.filter((r) => r.fork).length, 50)
  assert.ok(a.repositories.some((r) => r.archived))
  assert.equal(a.grouping, 'topic')
  assert.ok(a.repositories.every((r) => r.category === 'Developer tools'))
  assert.deepEqual(await request(handle), a)
  assert.deepEqual(pages, [1, 2])
  assert.deepEqual(batches, [80, 21])
})

test('infers work types from metadata when a classification result omits a repository', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(
      url.startsWith('https://api.github.com/')
        ? [
            { ...repo(1), topics: ['machine-learning'] },
            { ...repo(2), name: 'simple-proxy' },
            { ...repo(3), description: 'An operating system kernel' },
            repo(4),
          ]
        : { choices: [{ message: { content: '{"1":"Developer tools"}' } }] },
    ),
  )
  const data = await request(createRepositoryHandler({ apiKey: 'test-only' }))
  assert.equal(data.grouping, 'metadata')
  assert.deepEqual(
    data.repositories.map((r) => r.category),
    [
      'AI & machine learning',
      'Networking',
      'Systems & infrastructure',
      'Other projects',
    ],
  )
})
test('serves metadata for the normal cache interval on a billing refusal, then recovers on refresh', async (t) => {
  const start = Date.now()
  let now = start
  let attempts = 0
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.startsWith('https://api.github.com/'))
      return Response.json([repo(1)])
    attempts++
    if (attempts === 1) return new Response(null, { status: 402 })
    return Response.json({
      choices: [{ message: { content: '{"1":"Developer tools"}' } }],
    })
  })
  const handle = createRepositoryHandler({ apiKey: 'test-only' })
  const fallback = await request(handle)
  assert.equal(fallback.grouping, 'metadata')
  assert.equal(fallback.repositories.length, 1)
  now += 6 * 60_000
  assert.deepEqual(await request(handle), fallback)
  assert.equal(attempts, 1)
  now = start + 3_600_000
  const refreshed = await request(handle)
  assert.equal(attempts, 2)
  assert.equal(refreshed.grouping, 'topic')
  assert.equal(refreshed.repositories[0].category, 'Developer tools')
})

test('cold starts reuse JSON and refresh only new or changed classifications', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'portfolio-catalogue-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const store = createFileStore(join(dir, 'catalogue.json'))
  const coldRequest = () =>
    request(createRepositoryHandler({ apiKey: 'test-only', store }))
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const stable = { ...repo(1), topics: ['a', 'b'] }
  let projects = [stable, repo(2), repo(3)]
  let githubRequests = 0
  const batches = []
  let modelAvailable = true
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://api.github.com/')) {
      githubRequests++
      return projects
        ? Response.json(projects)
        : new Response(null, { status: 503 })
    }
    const ids = JSON.parse(JSON.parse(options.body).messages[1].content).map(
      (r) => r.id,
    )
    batches.push(ids)
    if (!modelAvailable) return new Response(null, { status: 429 })
    const content = JSON.stringify(
      Object.fromEntries(ids.map((id) => [id, 'Developer tools'])),
    )
    return Response.json({ choices: [{ message: { content } }] })
  })
  const first = await coldRequest()
  assert.deepEqual(await coldRequest(), first)
  assert.equal(githubRequests, 1)
  now += 3_600_001
  projects = [
    { ...stable, topics: ['b', 'a'], archived: false },
    { ...repo(2), description: 'New purpose' },
    repo(4),
  ]
  modelAvailable = false
  const partial = await coldRequest()
  assert.equal(partial.grouping, 'mixed')
  assert.equal(partial.repositories[0].category, 'Developer tools')
  assert.deepEqual(
    partial.repositories.map((r) => r.id),
    [1, 2, 4],
  )
  now += 300_001
  modelAvailable = true
  const refreshed = await coldRequest()
  assert.equal(refreshed.grouping, 'topic')
  assert.deepEqual(batches, [
    [1, 2, 3],
    [2, 4],
    [2, 4],
  ])
  now += 3_600_001
  projects = null
  assert.deepEqual(await coldRequest(), { ...refreshed, stale: true })
})
