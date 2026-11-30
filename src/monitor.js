import './monitor.css'

const duration = 880

function ease(value) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

export function setupMonitor(links, getComputer) {
  const dialog = document.querySelector('.monitor')
  const shell = dialog.querySelector('.crt-case')
  const glass = dialog.querySelector('.crt-glass')
  const screen = dialog.querySelector('.crt-scroll')
  const directory = dialog.querySelector('select')
  const intro = document.querySelector('.intro')
  const main = document.querySelector('main')
  const sections = links.map((link) => document.querySelector(link.hash))
  const pc = document.querySelector('.object')
  const placeholder = document.createElement('div')
  placeholder.setAttribute('aria-hidden', 'true')
  const dimmer = document.createElement('div')
  dimmer.className = 'monitor-shade'
  dialog.prepend(dimmer)
  const pages = new Map([['desktop', intro]])
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let opener, surface, camera, origin, destination, frameBox
  let pageName = 'desktop'
  let returnScroll = 0
  let progress = 0
  let target = 0
  let frame = 0
  let mounted = false

  for (const [i, link] of links.entries()) {
    const name = link.hash.slice(1)
    pages.set(name, sections[i])
    directory.add(new Option(link.textContent.trim(), name))
  }

  function navigate(name = 'desktop') {
    if (!pages.has(name)) return
    const hash = name === 'desktop' ? '#desktop' : '#desktop/' + name
    if (location.hash === hash && dialog.open) return
    const depth = dialog.open ? history.state?.monitorDepth : 0
    history.pushState(
      depth == null ? null : { monitorDepth: depth + 1 },
      '',
      hash,
    )
    sync()
  }

  function exit() {
    if (!target) return
    if (history.state?.monitorDepth) history.go(-history.state.monitorDepth)
    else {
      history.replaceState(
        null,
        '',
        location.pathname + location.search + '#home',
      )
      sync()
    }
  }

  function showPage() {
    for (const [key, page] of pages) page.hidden = key !== pageName
    directory.value = pageName
    screen.scrollTop = 0
    const title = pages.get(pageName).querySelector('h1,h2')
    title.tabIndex = -1
    title.focus({ preventScroll: true })
  }

  function mountPages() {
    placeholder.style.height = intro.offsetHeight + 'px'
    intro.replaceWith(placeholder)
    screen.append(intro, ...sections)
    mounted = true
    showPage()
  }

  function restorePages() {
    for (const page of pages.values()) page.hidden = false
    placeholder.replaceWith(intro)
    main.append(...sections)
    mounted = false
    window.scrollTo({ top: returnScroll, behavior: 'instant' })
  }

  // Measure only on entry and resize. Animation frames write compositor properties.
  function measure() {
    shell.style.transform = 'none'
    frameBox = shell.getBoundingClientRect()
    destination = glass.getBoundingClientRect()
    origin = pc.getBoundingClientRect()
    surface.style.width = origin.width + 'px'
    surface.style.height = origin.height + 'px'
  }

  function paint() {
    const travel = ease(progress)
    const alignment = ease(progress / 0.68)
    const face = camera?.projectScreen(
      alignment,
      origin.width,
      origin.height,
    ) || {
      x: origin.width * 0.48,
      y: origin.height * 0.43,
      width: origin.width * 0.32,
      height: origin.height * 0.35,
    }
    const fitX = destination.width / Math.max(face.width, 1)
    const fitY = destination.height / Math.max(face.height, 1)
    // Keep the model proportional until the glass fills the view. Match the
    // responsive desktop's final aspect ratio as the real casing fades out.
    const fit = Math.min(fitX, fitY)
    const stretch = ease((progress - 0.48) / 0.52)
    const sx = fit ** travel * (fitX / fit) ** stretch
    const sy = fit ** travel * (fitY / fit) ** stretch
    const cx =
      (origin.left + face.x) * (1 - travel) +
      (destination.left + destination.width / 2) * travel
    const cy =
      (origin.top + face.y) * (1 - travel) +
      (destination.top + destination.height / 2) * travel
    surface.style.transform =
      'translate3d(' +
      (cx - face.x * sx) +
      'px,' +
      (cy - face.y * sy) +
      'px,0) scale(' +
      sx +
      ',' +
      sy +
      ')'

    // Both renderers share the same projected glass rectangle throughout the dissolve.
    const scaleX = (face.width * sx) / destination.width
    const scaleY = (face.height * sy) / destination.height
    const dx =
      cx -
      (face.width * sx) / 2 -
      frameBox.left -
      (destination.left - frameBox.left) * scaleX
    const dy =
      cy -
      (face.height * sy) / 2 -
      frameBox.top -
      (destination.top - frameBox.top) * scaleY
    shell.style.transform =
      'translate3d(' +
      dx +
      'px,' +
      dy +
      'px,0) scale(' +
      scaleX +
      ',' +
      scaleY +
      ')'
    const blend = ease((progress - 0.46) / 0.43)
    shell.style.opacity = blend
    // Keep the model lit beneath the incoming glass to avoid a dark flash.
    surface.style.opacity = 1 - ease((progress - 0.64) / 0.23)
    dimmer.style.opacity = ease(progress / 0.62)
    screen.style.opacity = ease((progress - 0.62) / 0.32)
  }

  function finishClose() {
    if (mounted) restorePages()
    camera?.restore()
    surface.classList.remove('monitor-surface')
    for (const key of ['width', 'height', 'transform', 'opacity'])
      surface.style.removeProperty(key)
    if (camera && surface.isConnected) pc.append(surface)
    else surface.remove()
    camera = surface = null
    pc.classList.remove('screen-in-flight')
    dialog.close()
    document.documentElement.classList.remove('monitor-open')
    main.style.minHeight = ''
    window.scrollTo({ top: returnScroll, behavior: 'instant' })
    opener?.focus({ preventScroll: true })
  }

  function draw() {
    // Reparent the actual interactive content only while the landing is covered.
    if (progress >= 0.62 && !mounted) mountPages()
    else if (progress < 0.62 && mounted) restorePages()
    paint()
    if (progress === target) {
      dialog.classList.remove('aligning')
      if (progress === 0) finishClose()
      else shell.style.transform = 'none'
    }
  }

  function moveTo(next) {
    cancelAnimationFrame(frame)
    target = next
    const visible = origin.bottom > 0 && origin.top < innerHeight
    if (motion.matches || !visible || progress === next) {
      progress = next
      draw()
      return
    }
    dialog.classList.add('aligning')
    const from = progress
    const started = performance.now()
    function tick(now) {
      const distance = Math.min(
        Math.abs(next - from),
        Math.max(0, now - started) / duration,
      )
      progress = from + Math.sign(next - from) * distance
      if (distance === Math.abs(next - from)) progress = next
      draw()
      if (progress !== next) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function begin() {
    opener = document.activeElement?.closest('a,button') || pc
    returnScroll = window.scrollY
    main.style.minHeight = main.offsetHeight + 'px'
    document.documentElement.classList.add('monitor-open')
    camera = getComputer()?.beginFocus()
    surface = camera?.canvas || pc.querySelector('.poster').cloneNode()
    surface.removeAttribute('aria-label')
    surface.setAttribute('aria-hidden', 'true')
    surface.classList.add('monitor-surface')
    pc.classList.add('screen-in-flight')
    dialog.insertBefore(surface, shell)
    dialog.showModal()
    measure()
    paint()
  }

  function sync() {
    const match = /^#desktop(?:\/([\w-]+))?$/.exec(location.hash)
    const name = match && (match[1] || 'desktop')
    if (!pages.has(name)) {
      if (dialog.open && target) moveTo(0)
      return
    }
    pageName = name
    if (!dialog.open) begin()
    else if (mounted) showPage()
    if (target !== 1) moveTo(1)
  }

  window.addEventListener('resize', () => {
    if (dialog.open) {
      measure()
      paint()
    }
  })
  motion.addEventListener('change', () => {
    if (dialog.open) moveTo(target)
  })
  dialog.addEventListener('click', (event) => {
    const link = event.target.closest('.disk-link')
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return
    event.preventDefault()
    navigate(link.hash.slice(1))
  })
  directory.addEventListener('change', () => navigate(directory.value))
  dialog.querySelector('.crt-exit').addEventListener('click', exit)
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    exit()
  })
  window.addEventListener('hashchange', sync)
  sync()
  return navigate
}
