import { inferWorkType } from '../shared/work-types.js'

const cacheKey = 'portfolio.public-repository-catalogue.v1'
const catalogue = document.querySelector('.repo-catalogue')
const status = document.getElementById('feed-status')
const retry = document.getElementById('retry-feed')
const kind = document.getElementById('repo-kind')
const language = document.getElementById('repo-language')
const workType = document.getElementById('repo-work-type')
const filters = document.querySelector('.repo-filters')
let current

function element(tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}

function projectCard(repo) {
  const card = document.createElement('a')
  card.className = 'repo-card'
  card.href = 'https://github.com/arijitkroy/' + encodeURIComponent(repo.name)
  card.target = '_blank'
  card.rel = 'noreferrer'
  card.append(element('h4', repo.name))
  if (repo.description) card.append(element('p', repo.description))
  const meta = [
    repo.fork ? 'Fork' : '',
    repo.archived ? 'Archived' : '',
  ].filter(Boolean)
  if (meta.length) card.append(element('span', meta.join(' · ')))
  return card
}

function repositoryLanguage(repo) {
  return repo.language || 'Unspecified language'
}

function updateOptions(select, allLabel, repos, valueOf) {
  const selected = select.value
  const counts = new Map()
  for (const repo of repos) {
    const value = valueOf(repo)
    counts.set(value, (counts.get(value) || 0) + 1)
  }
  // Keep an active filter when another selection brings its count to zero.
  if (selected && !counts.has(selected)) counts.set(selected, 0)
  const options = [...counts.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => new Option(value + ' (' + counts.get(value) + ')', value))
  select.replaceChildren(
    new Option(allLabel + ' (' + repos.length + ')', ''),
    ...options,
  )
  select.value = selected
}

function render() {
  const groups = new Map()
  const repos = current.repositories
  const matchesLanguage = (repo) =>
    !language.value || repositoryLanguage(repo) === language.value
  const matchesType = (repo) =>
    !workType.value || repo.category === workType.value
  const matchesKind = (repo) =>
    kind.value === 'all' || repo.fork === (kind.value === 'forks')

  const matchingLanguageAndType = repos.filter(
    (repo) => matchesLanguage(repo) && matchesType(repo),
  )
  const forks = matchingLanguageAndType.filter((repo) => repo.fork).length
  kind.options[0].textContent =
    'All repositories (' + matchingLanguageAndType.length + ')'
  kind.options[1].textContent =
    'Originals (' + (matchingLanguageAndType.length - forks) + ')'
  kind.options[2].textContent = 'Forks (' + forks + ')'
  filters.hidden = !repos.length
  const matchingKind = repos.filter(matchesKind)
  updateOptions(
    language,
    'All languages',
    matchingKind.filter(matchesType),
    repositoryLanguage,
  )
  updateOptions(
    workType,
    'All work types',
    matchingKind.filter(matchesLanguage),
    (repo) => repo.category,
  )
  const visible = matchingLanguageAndType.filter(matchesKind)
  for (const repo of visible) {
    if (!groups.has(repo.category)) groups.set(repo.category, [])
    groups.get(repo.category).push(repo)
  }
  const content = document.createDocumentFragment()
  for (const category of [...groups.keys()].sort((a, b) =>
    a.localeCompare(b),
  )) {
    const projects = groups.get(category)
    const group = document.createElement('div')
    group.className = 'repo-group'
    const heading = element('h3', category)
    heading.append(element('small', String(projects.length)))
    const grid = document.createElement('div')
    grid.className = 'repo-list'
    grid.append(...projects.map(projectCard))
    group.append(heading, grid)
    content.append(group)
  }
  catalogue.replaceChildren(content)
  status.textContent = [
    !repos.length
      ? 'No public repositories to show.'
      : !visible.length
        ? 'No repositories match these filters.'
        : 'Showing ' +
          visible.length +
          ' of ' +
          repos.length +
          ' repositories.',
    current.stale ? 'Showing the last saved catalogue.' : '',
  ]
    .filter(Boolean)
    .join(' ')
}
kind.addEventListener('change', render)
language.addEventListener('change', render)
workType.addEventListener('change', render)

function normalizeCatalogue(data) {
  if (!Array.isArray(data?.repositories)) throw new Error('Invalid catalogue')
  if (data.grouping !== 'language') return data
  // Earlier API responses used programming languages as categories.
  return {
    ...data,
    grouping: 'metadata',
    repositories: data.repositories.map((repo) => ({
      ...repo,
      category: inferWorkType(repo),
    })),
  }
}

export async function loadRepositories() {
  retry.hidden = true
  if (!current) {
    try {
      const saved = JSON.parse(localStorage.getItem(cacheKey))
      if (Array.isArray(saved?.repositories)) {
        current = { ...normalizeCatalogue(saved), stale: true }
        render()
      }
    } catch {
      /* Storage is optional. */
    }
  }
  status.textContent = 'Loading the repository catalogue·'
  try {
    const response = await fetch('/api/repositories', {
      signal: AbortSignal.timeout(60000),
    })
    if (!response.ok) throw new Error('Catalogue unavailable')
    const data = normalizeCatalogue(await response.json())
    current = data
    render()
    retry.hidden = !data.stale
    try {
      localStorage.setItem(cacheKey, JSON.stringify(data))
    } catch {
      /* Storage is optional. */
    }
  } catch {
    if (current) {
      current.stale = true
      render()
    } else {
      status.textContent =
        'The catalogue is unavailable. Browse the repositories on GitHub or try again.'
    }
    retry.hidden = false
  }
}
