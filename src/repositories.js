const profile = 'arijitkroy'
const cacheKey = 'portfolio.latest-public-repositories.v1'
const list = document.querySelector('.repo-list')
const status = document.getElementById('feed-status')
const retry = document.getElementById('retry-feed')

function renderRepositories(repositories) {
  const cards = repositories.map(({ name, description, language }) => {
    const card = document.createElement('a')
    card.className = 'repo-card'
    card.href = 'https://github.com/' + profile + '/' + encodeURIComponent(name)
    card.target = '_blank'
    card.rel = 'noreferrer'
    const title = document.createElement('h3')
    title.textContent = name
    card.append(title)
    if (description) {
      const copy = document.createElement('p')
      copy.textContent = description
      card.append(copy)
    }
    if (language) {
      const tag = document.createElement('span')
      tag.textContent = language
      card.append(tag)
    }
    return card
  })
  list.replaceChildren(...cards)
}

export async function loadRepositories() {
  retry.hidden = true
  status.textContent = 'Checking GitHub…'
  let cached
  try {
    cached = JSON.parse(localStorage.getItem(cacheKey))
    if (Array.isArray(cached)) renderRepositories(cached)
  } catch {
    cached = null
  }

  try {
    const repos = []
    const pageSize = 30
    const signal = AbortSignal.timeout(10000)
    for (let page = 1; repos.length < 6; page++) {
      const query = new URLSearchParams({
        sort: 'created',
        direction: 'desc',
        per_page: pageSize,
        page,
      })
      const response = await fetch(
        'https://api.github.com/users/' + profile + '/repos?' + query,
        { signal },
      )
      if (!response.ok) throw new Error('GitHub request failed')
      const items = await response.json()
      for (const { name, archived, description, language } of items) {
        if (!archived && repos.length < 6)
          repos.push({ name, description, language })
      }
      if (items.length < pageSize) break
    }
    renderRepositories(repos)
    status.textContent = repos.length ? '' : 'No public repositories to show.'
    try {
      localStorage.setItem(cacheKey, JSON.stringify(repos))
    } catch {
      /* Storage is optional. */
    }
  } catch {
    status.textContent = cached?.length
      ? 'Showing saved repositories. GitHub is currently unavailable.'
      : 'GitHub is currently unavailable. Browse all repositories or try again.'
    retry.hidden = false
  }
}
