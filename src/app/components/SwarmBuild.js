"use client"

import { useEffect } from "react"

const COLORS = ["#F24E1E", "#A259FF", "#1ABCFE", "#0ACF83", "#FF7262", "#FFC700", "#0D99FF", "#E8467C"]
const NAMES = ["Ada", "Linus", "Grace", "Alan", "Margaret", "Ken", "Barbara", "Dennis"]
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "LINK", "META", "TITLE"])
const COMPONENT_TAGS = new Set(["SECTION", "ARTICLE", "NAV", "HEADER", "FOOTER", "ASIDE", "FIGURE", "FORM", "BUTTON"])
const TEXT_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "LABEL", "A", "BLOCKQUOTE", "CODE", "SMALL", "STRONG", "EM", "TIME"])
const MEDIA_TAGS = new Set(["IMG", "VIDEO", "IFRAME", "SVG"])
const MAX_ITEMS = 1200
const MAX_PAGE_HEIGHT = 40000
const easeInOut = (value) => (value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2)
const easeOut = (value) => 1 - Math.pow(1 - value, 3)

function isBuildComponent(source, style, rect) {
  if (COMPONENT_TAGS.has(source.tagName)) return true
  if (source.matches('input, select, textarea, [role="button"], [data-component]')) return true
  if (TEXT_TAGS.has(source.tagName) && source.textContent.trim()) return true
  if (source.tagName === "SPAN" && source.children.length === 0 && source.textContent.trim().length > 1) return true
  if (source.tagName === "DIV" && [...source.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim())) return true
  if (source.tagName === "DIV" && source.closest("footer")) {
    const hasHeading = source.querySelector(":scope > h1, :scope > h2, :scope > h3, :scope > h4")
    const isFooterLeaf = source.parentElement?.tagName === "FOOTER" && !source.querySelector(":scope > div")
    if (hasHeading || isFooterLeaf) return true
  }
  if (MEDIA_TAGS.has(source.tagName)) return true
  if (source.tagName === "MAIN" || source.tagName === "DIV" || source.tagName === "LI") {
    const hasBackground = (style.backgroundColor !== "transparent" && style.backgroundColor !== "rgba(0, 0, 0, 0)") || style.backgroundImage !== "none"
    const hasBorder = ["Top", "Right", "Bottom", "Left"].some((side) =>
      parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== "none"
    )
    const hasShadow = style.boxShadow !== "none"
    const substantial = rect.width >= 120 && rect.height >= 64
    // Capture visible layout boxes as individual build targets, even when they
    // are transparent. The reference engine rebuilds DOM components, not just
    // visibly painted cards; filtering only styled boxes collapses a page to a
    // few dozen tasks and skips its actual content structure.
    const hasDirectText = [...source.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()
    )
    const hasDirectComponent = [...source.children].some((child) =>
      TEXT_TAGS.has(child.tagName) || MEDIA_TAGS.has(child.tagName) || COMPONENT_TAGS.has(child.tagName) ||
      child.matches('input, select, textarea, [role="button"], [data-component]')
    )
    const hasOwnComponentContent = hasDirectText || hasDirectComponent
    return source.tagName !== "MAIN" && substantial && hasOwnComponentContent &&
      (hasBackground || hasBorder || hasShadow || hasDirectText || hasDirectComponent)
  }
  return false
}

function copyComputedStyle(source, clone) {
  const style = getComputedStyle(source)
  for (let i = 0; i < style.length; i++) {
    const property = style[i]
    clone.style.setProperty(property, style.getPropertyValue(property), style.getPropertyPriority(property))
  }
  return style
}

function dragEnd(item, x, y) {
  const right = window.innerWidth - 30
  const bottom = window.innerHeight - 40
  const endX = item.width + x > right - 16 ? Math.max(x + Math.min(item.width, 40), right) : x + item.width
  const endY = item.height + y > bottom - 16 ? Math.max(y + Math.min(item.height, 40), bottom) : y + item.height
  return {
    x: Math.min(endX, x + item.width),
    y: Math.min(endY, y + item.height),
  }
}

function copyPseudo(source, clone, pseudo, originalVisibility, clonedElements) {
  const style = getComputedStyle(source, pseudo)
  if (!style.content || style.content === "none" || style.content === "normal" || style.display === "none") return
  const span = document.createElement("span")
  const match = style.content.match(/^(["'])(.*)\1$/)
  if (match) span.textContent = match[2].replace(/\\(["'\\])/g, "$1")
  else if (/^url\(/.test(style.content)) {
    const url = style.content.match(/^url\(["']?([^"')]+)["']?\)/)?.[1]
    if (url) {
      const image = document.createElement("img")
      image.src = url
      span.appendChild(image)
    }
  }
  copyComputedStyle(source, span)
  for (let i = 0; i < style.length; i++) {
    const property = style[i]
    span.style.setProperty(property, style.getPropertyValue(property), style.getPropertyPriority(property))
  }
  span.style.setProperty("content", "normal")
  originalVisibility.set(span, style.visibility)
  clonedElements.push(span)
  span.style.setProperty("visibility", "hidden", "important")
  if (pseudo === "::before") clone.insertBefore(span, clone.firstChild)
  else clone.appendChild(span)
}

function buildSnapshot() {
  const sourceBody = document.body
  const body = sourceBody.cloneNode(true)
  copyComputedStyle(sourceBody, body)
  const items = []
  const clonedElements = []
  const componentByClone = new WeakMap()
  const sourceByClone = new WeakMap()
  const originalVisibility = new WeakMap()
  const fixedLayer = document.createElement("div")
  const pageWidth = Math.max(document.documentElement.clientWidth, window.innerWidth)
  const pageHeight = Math.min(Math.max(document.documentElement.scrollHeight, window.innerHeight), MAX_PAGE_HEIGHT)
  let order = 0

  const copyTree = (source, clone, parentItem = null, isRoot = false) => {
    if (source.nodeType !== Node.ELEMENT_NODE) return null
    if (source.tagName === "CANVAS") return null
    if (SKIP_TAGS.has(source.tagName) || source.closest("[data-cursor-ui]")) return null

    const style = copyComputedStyle(source, clone)
    sourceByClone.set(clone, source)
    clonedElements.push(clone)
    originalVisibility.set(clone, style.visibility)
    if (style.visibility === "visible") clone.style.removeProperty("visibility")
    const rect = source.getBoundingClientRect()
    // Animated content can still be part of the page while its entrance
    // animation is at opacity 0 (About's tab panel uses Framer Motion). Keep
    // it in the snapshot and remove the transient animation state from the
    // clone so the build can reveal it in its real document position.
    const entering = Number(style.opacity) === 0
    if (entering) {
      clone.style.setProperty("opacity", "1", "important")
      clone.style.setProperty("transform", "none", "important")
      clone.style.setProperty("transition", "none", "important")
      clone.style.setProperty("animation", "none", "important")
    }
    const hidden = style.display === "none" || style.visibility === "hidden"
    const isFixed = style.position === "fixed"

    if (source.tagName === "INPUT" || source.tagName === "TEXTAREA") {
      clone.value = source.value
      clone.setAttribute("value", source.value)
    }
    if (source.tagName === "INPUT") clone.checked = source.checked
    if (source.tagName === "OPTION") clone.selected = source.selected
    if (source.tagName === "IMG") clone.loading = "eager"
    if (source.tagName === "VIDEO") {
      clone.muted = true
      clone.autoplay = false
      clone.controls = false
      if (source.poster) clone.poster = source.poster
    }
    if (source.tagName === "AUDIO") return null
    let capturedItem = null
    const onScreenInDocument = isFixed
      ? rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth
      : rect.bottom + window.scrollY > 0 && rect.top + window.scrollY < pageHeight && rect.right > 0 && rect.left < pageWidth
    const isComponent = isBuildComponent(source, style, rect)
    if (!isRoot && isComponent && items.length < MAX_ITEMS && !hidden && rect.width > 1 && rect.height > 1 && onScreenInDocument) {
      capturedItem = {
        source,
        node: clone,
        x: rect.left + (isFixed ? 0 : window.scrollX),
        y: rect.top + (isFixed ? 0 : window.scrollY),
        width: rect.width,
        height: rect.height,
        fixed: isFixed,
        depth: parentItem ? parentItem.depth + 1 : 0,
        order: order++,
        parent: parentItem,
        revealed: false,
        assigned: false,
      }
      items.push(capturedItem)
      componentByClone.set(clone, capturedItem)
      clone.style.setProperty("visibility", "hidden", "important")
    }

    if (capturedItem || parentItem) clone.style.setProperty("visibility", "hidden", "important")

    const sourceChildren = [...source.childNodes]
    const cloneChildren = [...clone.childNodes]
    sourceChildren.forEach((sourceChild, index) => {
      const cloneChild = cloneChildren[index]
      if (!cloneChild) return
      if (sourceChild.nodeType === Node.ELEMENT_NODE) {
        const copied = copyTree(sourceChild, cloneChild, capturedItem || parentItem, false)
        if (!copied && cloneChild.parentNode) cloneChild.remove()
      }
    })
    if (!isRoot && source.tagName !== "SVG") {
      copyPseudo(source, clone, "::before", originalVisibility, clonedElements)
      copyPseudo(source, clone, "::after", originalVisibility, clonedElements)
    }
    if (isFixed) {
      clone.style.setProperty("position", "fixed", "important")
      fixedLayer.appendChild(clone)
    }
    return clone
  }

  const sourceChildren = [...sourceBody.childNodes]
  const cloneChildren = [...body.childNodes]
  sourceChildren.forEach((sourceChild, index) => {
    if (sourceChild.nodeType !== Node.ELEMENT_NODE || !cloneChildren[index]) return
    const copied = copyTree(sourceChild, cloneChildren[index], null, false)
    if (!copied && cloneChildren[index].parentNode) cloneChildren[index].remove()
  })

  body.style.setProperty("position", "relative", "important")
  body.style.setProperty("left", "0", "important")
  body.style.setProperty("top", "0", "important")
  body.style.setProperty("width", `${pageWidth}px`, "important")
  body.style.setProperty("min-height", `${pageHeight}px`, "important")
  body.style.setProperty("height", "auto", "important")
  body.style.setProperty("margin", "0", "important")
  body.style.setProperty("overflow", "visible", "important")
  body.style.setProperty("background-color", "transparent", "important")
  body.style.setProperty("background-image", "none", "important")

  items.sort((a, b) => a.y - b.y || a.depth - b.depth || a.order - b.order)
  const limitedItems = items
  const tracked = new Set(limitedItems)
  limitedItems.forEach((item) => {
    let parent = item.parent
    while (parent && !tracked.has(parent)) parent = parent.parent
    item.parent = parent
  })

  return { body, fixedLayer, items: limitedItems, pageWidth, pageHeight, componentByClone, sourceByClone, originalVisibility, clonedElements }
}

export default function SwarmBuild() {
  useEffect(() => {
    const snapshot = buildSnapshot()
    const liveContent = document.querySelector("main")
    const hiddenSourceNodes = [...(liveContent?.children || [])]
      .filter((node) => node.tagName !== "CANVAS")
      .map((node) => ({ node, visibility: node.style.visibility }))
    hiddenSourceNodes.forEach(({ node }) => node.style.setProperty("visibility", "hidden", "important"))
    const host = document.createElement("div")
    host.setAttribute("aria-label", "Swarm page rebuild")
    host.setAttribute("data-cursor-ui", "")
    Object.assign(host.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483000",
      pointerEvents: "none",
    })
    document.body.appendChild(host)

    const shadow = host.attachShadow({ mode: "open" })
    const style = document.createElement("style")
    style.textContent = `
      :host { all: initial; }
      .viewport { position: fixed; inset: 0; overflow: hidden; isolation: isolate; background: transparent; color: #fff; font: 12px/1.4 Arial, sans-serif; pointer-events: none; }
      .page { position: absolute; z-index: 1; left: 0; top: 0; transform: translate3d(0, 0, 0); transform-origin: top left; will-change: transform; pointer-events:none; }
      .page-body { box-sizing: border-box; }
      .fixed-layer { position: fixed; z-index: 2; inset: 0; pointer-events: none; }
      .agent-layer { position: fixed; z-index: 100001; inset: 0; pointer-events: none; }
      .agent { position: absolute; left: 0; top: 0; width: 1px; height: 1px; will-change: transform; }
      .arrow { width: 26px; height: 28px; overflow: visible; filter: drop-shadow(0 1px 2px #000); }
      .crosshair { display:none; width:24px; height:24px; filter:drop-shadow(0 1px 2px #000); }
      .agent.drawing .arrow { display:none; }
      .agent.drawing .crosshair { display:block; }
      .name { position: absolute; left: 16px; top: 16px; padding: 2px 5px; color: #fff; background: var(--agent-color); border-radius: 2px; white-space: nowrap; font: 10px/1.3 Arial,sans-serif; }
      .drag-box { position:absolute; left:0; top:0; display:none; box-sizing:border-box; border:1px solid var(--agent-color); background:rgba(145,145,145,.24); pointer-events:none; }
      .measurement { position:absolute; right:0; top:-20px; padding:2px 4px; color:#fff; background:var(--agent-color); font:10px/1.2 Arial,sans-serif; white-space:nowrap; }
      .progress { position: fixed; z-index: 100002; left: 0; right: 0; top: 0; height: 2px; background: #ffffff20; }
      .progress > i { display:block; height:100%; width:0; background:#facc15; transition:width .12s linear; }
    `
    shadow.append(style)

    const viewport = document.createElement("div")
    viewport.className = "viewport"
    const page = document.createElement("div")
    page.className = "page"
    page.style.width = `${snapshot.pageWidth}px`
    page.style.minHeight = `${snapshot.pageHeight}px`
    snapshot.body.classList.add("page-body")
    page.append(snapshot.body)
    snapshot.fixedLayer.className = "fixed-layer"
    viewport.append(page, snapshot.fixedLayer)
    const progress = document.createElement("div")
    progress.className = "progress"
    progress.style.display = "none"
    const progressFill = document.createElement("i")
    progress.append(progressFill)
    viewport.append(progress)
    const agentLayer = document.createElement("div")
    agentLayer.className = "agent-layer"
    viewport.append(agentLayer)

    const agents = Array.from({ length: 8 }, (_, index) => {
      const dragBox = document.createElement("div")
      dragBox.className = "drag-box"
      dragBox.style.setProperty("--agent-color", COLORS[index])
      const measurement = document.createElement("span")
      measurement.className = "measurement"
      dragBox.append(measurement)
      agentLayer.append(dragBox)
      const el = document.createElement("div")
      el.className = "agent"
      el.style.setProperty("--agent-color", COLORS[index])
      el.innerHTML = `<svg class="arrow" viewBox="0 0 24 26" aria-hidden="true"><path d="M3 2 22 10.5 13.5 13.5 10.5 23 3 2Z" fill="${COLORS[index]}" stroke="white" stroke-width="1.4" stroke-linejoin="round"/></svg><svg class="crosshair" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20" stroke="white" stroke-width="4"/><path d="M12 2v20M2 12h20" stroke="${COLORS[index]}" stroke-width="1.6"/></svg><span class="name">${NAMES[index]}</span>`
      agentLayer.append(el)
      return {
        el,
        arrow: el.querySelector(".arrow"),
        dragBox,
        measurement,
        x: window.innerWidth / 2 + Math.cos(index * Math.PI / 4) * (66 + (index % 3) * 20),
        y: window.innerHeight / 2 + Math.sin(index * Math.PI / 4) * (50 + (index % 3) * 16),
        orbitVx: 0,
        orbitVy: 0,
        progress: 0,
        current: null,
        move: null,
        endX: 0,
        endY: 0,
        finishing: false,
        partialWidth: 0,
        partialHeight: 0,
        finishProgress: 0,
      }
    })
    shadow.append(viewport)

    let frameId
    let lastTime = 0
    let completedCount = 0
    let exiting = false
    let buildComplete = false
    let buildScrollY = window.scrollY
    let introStarted = performance.now()
    const introDuration = 1100
    const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const getUsableViewport = () => {
      const nav = document.querySelector("nav")
      const navRect = nav?.getBoundingClientRect()
      const top = navRect && navRect.top <= 1 && navRect.bottom > 0
        ? Math.min(navRect.bottom, window.innerHeight)
        : 0
      return { top, height: Math.max(1, window.innerHeight - top) }
    }
    const trackPointer = (event) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
    }
    window.addEventListener("pointermove", trackPointer, { passive: true })

    const orbitAgent = (agent, index, time, dt) => {
      const seconds = time / 1000
      const phase = seconds * (0.48 + (index % 3) * 0.06) + index * (Math.PI * 2 / agents.length) + Math.sin(seconds * 0.7 + index) * 0.22
      const radius = 62 + (index % 4) * 20 + Math.sin(seconds * 0.93 + index * 1.7) * 14
      const targetX = pointer.x + Math.cos(phase) * radius
      const targetY = pointer.y + Math.sin(phase) * radius * 0.68 + Math.sin(phase * 1.8 + seconds * 0.55) * 12
      const oldX = agent.x
      const oldY = agent.y
      agent.orbitVx += ((targetX - agent.x) * 24 - agent.orbitVx * 9.5) * dt
      agent.orbitVy += ((targetY - agent.y) * 24 - agent.orbitVy * 9.5) * dt
      agent.x += agent.orbitVx * dt
      agent.y += agent.orbitVy * dt
      const angle = Math.atan2(agent.y - oldY, agent.x - oldX) * 180 / Math.PI + 129
      agent.arrow.style.transform = `rotate(${angle}deg)`
      agent.el.style.transform = `translate3d(${agent.x}px, ${agent.y}px, 0)`
    }

    const syncScroll = () => {
      buildScrollY = window.scrollY
      page.style.transform = `translate3d(${-window.scrollX}px, ${-buildScrollY}px, 0)`
    }
    const reset = () => {
      completedCount = 0
      buildComplete = false
      buildScrollY = window.scrollY
      introStarted = performance.now()
      agents.forEach((agent, index) => {
        agent.el.style.display = "block"
        agent.progress = 0
        agent.current = null
        agent.move = null
        agent.endX = 0
        agent.endY = 0
        agent.finishing = false
        agent.finishProgress = 0
        agent.partialWidth = 0
        agent.partialHeight = 0
        agent.orbitVx = 0
        agent.orbitVy = 0
        agent.el.classList.remove("drawing")
        agent.dragBox.style.display = "none"
        const phase = index * Math.PI / 4
        agent.x = pointer.x + Math.cos(phase) * (66 + (index % 3) * 20)
        agent.y = pointer.y + Math.sin(phase) * (50 + (index % 3) * 16)
      })
      snapshot.items.forEach((item) => { item.revealed = false; item.assigned = false })
      snapshot.clonedElements.forEach((element) => element.style.setProperty("visibility", "hidden", "important"))
      lastTime = 0
      progress.style.display = "block"
      syncScroll()
    }
    const reveal = (item) => {
      if (!item.node.isConnected) return
      const revealTree = (node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return
        if (node !== item.node && snapshot.componentByClone.has(node)) return
        node.style.setProperty("visibility", snapshot.originalVisibility.get(node) || "visible", "important")
        node.style.setProperty("pointer-events", "auto", "important")
        for (const child of node.children) revealTree(child)
      }
      revealTree(item.node)
      item.revealed = true
      item.assigned = false
      completedCount++
    }

    const animate = (time) => {
      frameId = requestAnimationFrame(animate)
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 1 / 60
      lastTime = time
      if (exiting) return
      if (buildComplete) {
        syncScroll()
        agents.forEach((agent, index) => orbitAgent(agent, index, time, dt))
        return
      }
      if (!buildComplete && time - introStarted < introDuration) {
        agents.forEach((agent, index) => orbitAgent(agent, index, time, dt))
        return
      }
      syncScroll()
      const usable = getUsableViewport()
      const visibleTask = (item) => item.fixed || (
        item.y - buildScrollY <= window.innerHeight + 40 &&
        item.y + item.height - buildScrollY >= usable.top - 40
      )
      const available = snapshot.items
        .filter((item) => !item.revealed && !item.assigned && (!item.parent || item.parent.revealed) && visibleTask(item))
        .sort((a, b) => a.y - b.y || a.depth - b.depth || a.order - b.order)
      agents.forEach((agent, agentIndex) => {
        if (agent.current || !available.length) return
        const item = available.shift()
        item.assigned = true
        agent.current = item
        agent.move = null
        agent.progress = 0
        agent.finishing = false
        agent.finishProgress = 0
        agent.partialWidth = 0
        agent.partialHeight = 0
        agent.orbitVx = 0
        agent.orbitVy = 0
      })
      agents.forEach((agent, agentIndex) => {
        const item = agent.current
        if (!item) {
          orbitAgent(agent, agentIndex, time, dt)
          return
        }
        const targetX = item.x - (item.fixed ? 0 : window.scrollX)
        const targetY = item.y - (item.fixed ? 0 : buildScrollY)
        const dx = targetX - agent.x
        const dy = targetY - agent.y
        const distance = Math.hypot(dx, dy)
        // Assignment sets current immediately, so comparing current to item
        // skips the travel phase. Keep travelling until the cursor switches
        // to its crosshair state at the target.
        if (!agent.el.classList.contains("drawing")) {
          if (!agent.move || agent.move.item !== item) {
            const bend = (Math.random() < 0.5 ? -1 : 1) * (0.04 + Math.random() * 0.1) * Math.min(distance, 600)
            const duration = Math.max(0.14, Math.min(0.9, 0.12 + Math.sqrt(distance) * 0.021))
            agent.move = { item, x: agent.x, y: agent.y, bend, duration, progress: 0 }
          }
          const move = agent.move
          move.progress = Math.min(1, move.progress + dt / move.duration)
          const k = move.progress
          const eased = easeInOut(k)
          const pathX = targetX - move.x
          const pathY = targetY - move.y
          const pathLength = Math.hypot(pathX, pathY) || 1
          const offset = Math.sin(Math.PI * eased) * move.bend
          const oldX = agent.x
          const oldY = agent.y
          agent.x = move.x + pathX * eased - (pathY / pathLength) * offset
          agent.y = move.y + pathY * eased + (pathX / pathLength) * offset
          const moveAngle = Math.atan2(agent.y - oldY, agent.x - oldX) * 180 / Math.PI + 129
          agent.arrow.style.transform = `rotate(${moveAngle}deg)`
          if (move.progress >= 1) {
            agent.x = targetX
            agent.y = targetY
            agent.move = null
            agent.current = item
            agent.progress = 0
            const end = dragEnd(item, targetX, targetY)
            agent.endX = end.x
            agent.endY = end.y
            agent.finishing = false
            agent.el.classList.add("drawing")
          }
        } else {
          const end = dragEnd(item, targetX, targetY)
          agent.endX = end.x
          agent.endY = end.y
          let dragWidth
          let dragHeight
          if (!agent.finishing) {
            const dragDistance = Math.hypot(end.x - targetX, end.y - targetY)
            const dragDuration = Math.max(0.28, Math.min(0.95, Math.sqrt(dragDistance) * 0.021 / 0.75))
            agent.progress = Math.min(1, agent.progress + dt / dragDuration)
            const easedProgress = easeInOut(agent.progress)
            dragWidth = Math.max(0, end.x - targetX) * easedProgress
            dragHeight = Math.max(0, end.y - targetY) * easedProgress
          } else {
            agent.finishProgress = Math.min(1, agent.finishProgress + dt / 0.5)
            const ease = easeOut(agent.finishProgress)
            dragWidth = agent.partialWidth + (item.width - agent.partialWidth) * ease
            dragHeight = agent.partialHeight + (item.height - agent.partialHeight) * ease
          }
          agent.dragBox.style.display = "block"
          agent.dragBox.style.left = `${targetX}px`
          agent.dragBox.style.top = `${targetY}px`
          agent.dragBox.style.width = `${dragWidth}px`
          agent.dragBox.style.height = `${dragHeight}px`
          agent.measurement.textContent = `${Math.round(dragWidth)} × ${Math.round(dragHeight)}`
          agent.x = agent.finishing ? agent.endX : targetX + dragWidth
          agent.y = agent.finishing ? agent.endY : targetY + dragHeight
          if (!agent.finishing && agent.progress >= 1) {
            const partial = agent.endX < targetX + item.width - 0.5 || agent.endY < targetY + item.height - 0.5
            if (partial) {
              agent.finishing = true
              agent.partialWidth = dragWidth
              agent.partialHeight = dragHeight
              agent.finishProgress = 0
            } else {
              reveal(item)
              agent.dragBox.style.display = "none"
              agent.el.classList.remove("drawing")
              agent.progress = 0
              agent.current = null
              agent.move = null
            }
          } else if (agent.finishing && agent.finishProgress >= 1) {
            reveal(item)
            agent.dragBox.style.display = "none"
            agent.el.classList.remove("drawing")
            agent.progress = 0
            agent.current = null
            agent.finishing = false
            agent.move = null
          }
        }
        agent.el.style.transform = `translate3d(${agent.x}px, ${agent.y}px, 0)`
      })
      const ratio = snapshot.items.length ? completedCount / snapshot.items.length : 1
      progressFill.style.width = `${ratio * 100}%`
      const allDone = completedCount >= snapshot.items.length
      if (allDone) {
        buildComplete = true
        hiddenSourceNodes.forEach(({ node, visibility }) => {
          if (visibility) node.style.setProperty("visibility", visibility)
          else node.style.removeProperty("visibility")
        })
        page.remove()
        snapshot.fixedLayer.remove()
        progress.remove()
      }
      if (buildComplete) {
        agents.forEach((agent, index) => {
          agent.current = null
          agent.move = null
          orbitAgent(agent, index, time, dt)
          agent.el.style.display = "block"
        })
      }
    }

    const forwardLiveInteraction = (event) => {
      const clone = event.composedPath().find((node) => snapshot.sourceByClone.has(node))
      if (!clone) return
      const source = snapshot.sourceByClone.get(clone)
      if (!source?.isConnected) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (source instanceof HTMLInputElement || source instanceof HTMLTextAreaElement || source instanceof HTMLSelectElement) {
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(source), "value")?.set
        setter?.call(source, clone.value)
        source.dispatchEvent(new Event("input", { bubbles: true }))
        source.dispatchEvent(new Event("change", { bubbles: true }))
      }
      if (event.type === "click") source.click()
      else if (event.type === "submit" && source instanceof HTMLFormElement) source.requestSubmit()
    }
    page.addEventListener("click", forwardLiveInteraction, true)
    page.addEventListener("submit", forwardLiveInteraction, true)
    page.addEventListener("input", forwardLiveInteraction, true)
    page.addEventListener("change", forwardLiveInteraction, true)
    window.addEventListener("scroll", syncScroll, { passive: true })
    reset()
    frameId = requestAnimationFrame(animate)

    return () => {
      exiting = true
      cancelAnimationFrame(frameId)
      window.removeEventListener("scroll", syncScroll)
      window.removeEventListener("pointermove", trackPointer)
      hiddenSourceNodes.forEach(({ node, visibility }) => {
        if (visibility) node.style.setProperty("visibility", visibility)
        else node.style.removeProperty("visibility")
      })
      page.removeEventListener("click", forwardLiveInteraction, true)
      page.removeEventListener("submit", forwardLiveInteraction, true)
      page.removeEventListener("input", forwardLiveInteraction, true)
      page.removeEventListener("change", forwardLiveInteraction, true)
      host.remove()
    }
  }, [])

  return null
}
