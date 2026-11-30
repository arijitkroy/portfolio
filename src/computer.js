import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function texture(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function screenTexture() {
  return texture(640, 480, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(296, 190, 12, 320, 234, 378)
    glow.addColorStop(0, '#374421')
    glow.addColorStop(0.68, '#232c1a')
    glow.addColorStop(1, '#11180e')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#a7bf75'
    ctx.font = '16px monospace'
    ctx.fillText('AKR-OS v1.0', 35, 46)
    ctx.textAlign = 'right'
    ctx.fillText('ONLINE', w - 36, 46)
    ctx.strokeStyle = '#75815766'
    ctx.strokeRect(33, 61, w - 66, 1)
    ctx.fillStyle = '#090e072f'
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
    const glass = ctx.createLinearGradient(0, 0, w * 0.6, h)
    glass.addColorStop(0, '#e5efd51f')
    glass.addColorStop(0.48, '#ffffff00')
    ctx.fillStyle = glass
    ctx.fillRect(0, 0, w, h)
  })
}

const glyphs = {
  repositories: [
    '1110000111',
    '1010000101',
    '1110000111',
    '0010000100',
    '0001001000',
    '0000110000',
    '0001111000',
  ],
  services: [
    '0010000100',
    '0011001100',
    '0011111100',
    '0001111000',
    '0000110000',
    '0001110000',
    '0011100000',
  ],
  work: [
    '1111000000',
    '1001111110',
    '1111111111',
    '1000000001',
    '1000000001',
    '1000000001',
    '1111111111',
  ],
  about: [
    '0001111000',
    '0011111100',
    '0011111100',
    '0001111000',
    '0000000000',
    '0111111110',
    '1111111111',
  ],
  achievements: [
    '1111111111',
    '1011111101',
    '1111111111',
    '0011111100',
    '0001111000',
    '0000110000',
    '0011111100',
  ],
  contact: [
    '1111111111',
    '1100000011',
    '1010000101',
    '1001111001',
    '1000000001',
    '1000000001',
    '1111111111',
  ],
}

function buildDesktop(links) {
  const desktop = new THREE.Group()
  for (const [index, link] of links.entries()) {
    const id = link.hash.slice(1)
    const map = texture(320, 125, (ctx, w, h) => {
      ctx.fillStyle = '#263520'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#688850'
      ctx.lineWidth = 3
      ctx.strokeRect(2, 2, w - 4, h - 4)
      ctx.fillStyle = '#d1f9a0'
      glyphs[id].forEach((row, y) =>
        [...row].forEach((pixel, x) => {
          if (pixel === '1') ctx.fillRect(128 + x * 6, 10 + y * 6, 6, 6)
        }),
      )
      ctx.font = 'bold 36px monospace'
      ctx.textAlign = 'center'
      ctx.fillText(link.textContent.trim(), w / 2, 100)
    })
    const tile = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.342),
      new THREE.MeshBasicMaterial({ map }),
    )
    tile.position.set(
      index % 2 ? 0.477 : -0.477,
      2.057 - Math.floor(index / 2) * 0.366,
      0.959,
    )
    tile.userData.link = link
    desktop.add(tile)
  }
  return desktop
}

function buildFloppy() {
  const disk = new THREE.Group()
  function piece(width, height, depth, color, x, y, z) {
    const mesh = new THREE.Mesh(
      new RoundedBoxGeometry(width, height, depth, 1, 0.007),
      new THREE.MeshStandardMaterial({ color, roughness: 0.58 }),
    )
    mesh.position.set(x, y, z)
    disk.add(mesh)
    return mesh
  }
  const casing = piece(0.86, 0.038, 0.86, '#a7d679', 0, 0, 0)
  piece(0.55, 0.009, 0.24, '#b4b6a9', 0.03, 0.022, -0.3)
  piece(0.11, 0.01, 0.17, '#494e46', 0.2, 0.026, -0.3)
  piece(0.64, 0.009, 0.44, '#e8e3cd', 0, 0.022, 0.18)
  disk.visible = false
  return { disk, casing }
}

function buildComputer() {
  const model = new THREE.Group()
  const parts = new Map()
  const material = (color, roughness = 0.72) =>
    new THREE.MeshStandardMaterial({ color, roughness })
  const shell = material('#dbd3b9'),
    trim = material('#bcb49f'),
    foot = material('#625f52')
  const dark = material('#34362e'),
    slot = material('#232820'),
    keys = material('#e7dfc9')
  const accent = material('#b8d773'),
    mod = material('#aba591')
  const display = new THREE.MeshBasicMaterial({ map: screenTexture() })
  const indicator = material('#494b40')
  function addMesh(geometry, mat, x, y, z, tilt = 0) {
    geometry.rotateX(tilt)
    geometry.translate(x, y, z)
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(geometry)
  }
  function box(x, y, z, w, h, d, mat, radius = 0.015, tilt = 0) {
    addMesh(
      new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2)),
      mat,
      x,
      y,
      z,
      tilt,
    )
  }
  // The monitor sits in a two-piece moulded enclosure above the disk drive.
  box(0, 0.13, 0, 2.4, 0.2, 1.78, foot, 0.07)
  box(0, 0.49, 0, 2.78, 0.6, 1.98, shell, 0.09)
  box(0, 0.75, 0, 2.73, 0.055, 1.95, foot)
  box(0, 1.67, -0.12, 2.44, 1.81, 1.64, trim, 0.19)
  box(0, 1.69, 0.32, 2.6, 1.87, 1.04, shell, 0.17)
  box(0, 1.75, 0.823, 2.19, 1.47, 0.105, trim, 0.07)
  box(0, 1.75, 0.878, 2.1, 1.38, 0.095, dark, 0.07)
  box(
    0,
    1.75,
    0.928,
    1.98,
    1.27,
    0.055,
    display,
    0.028,
  )
  // Recessed louvers, floppy slot, buttons, and an inset asset plate.
  for (let i = 0; i < 14; i++) {
    box(1.219, 1.75, -0.78 + i * 0.062, 0.023, 0.69, 0.028, foot, 0.009)
    box(-1.219, 1.75, -0.78 + i * 0.062, 0.023, 0.69, 0.028, foot, 0.009)
  }
  for (let i = 0; i < 6; i++)
    box(-1.12 + i * 0.081, 0.49, 0.994, 0.033, 0.21, 0.018, foot, 0.009)
  box(0.52, 0.51, 0.997, 1.19, 0.175, 0.033, trim, 0.017)
  box(0.52, 0.538, 1.02, 1.07, 0.059, 0.024, slot)
  box(0.8, 0.414, 1.03, 0.28, 0.052, 0.054, mod)
  box(-0.28, 0.46, 1.01, 0.064, 0.041, 0.02, indicator)
  const plate = texture(240, 65, (ctx) => {
    ctx.fillStyle = '#44463a'
    ctx.fillRect(0, 0, 240, 65)
    ctx.fillStyle = '#c8d7a5'
    ctx.font = 'bold 43px monospace'
    ctx.fillText('AKR / 01', 10, 48)
  })
  addMesh(
    new THREE.PlaneGeometry(0.44, 0.118).toNonIndexed(),
    new THREE.MeshBasicMaterial({ map: plate }),
    -0.79,
    0.93,
    0.838,
  )
  // Low-profile keyboard on a slight incline, with staggered rows and key legends.
  const slope = 0.1
  box(0, 0.135, 1.63, 2.74, 0.21, 0.97, trim, 0.07, slope)
  box(0, 0.211, 1.63, 2.71, 0.14, 0.955, shell, 0.055, slope)
  box(0, 0.288, 1.63, 2.51, 0.025, 0.76, foot, 0.012, slope)
  const legend = document.createElement('canvas')
  legend.width = 1024
  legend.height = 320
  const pen = legend.getContext('2d')
  pen.fillStyle = '#514e43'
  pen.font = '500 18px monospace'
  pen.textAlign = 'center'
  const layout = ['1234567890-=', 'QWERTYUIOP[]', 'ASDFGHJKL;', 'ZXCVBNM']
  for (let row = 0; row < 5; row++) {
    const z = 1.325 + row * 0.153
    const rowY = 0.324 - (z - 1.63) * Math.tan(slope)
    const widths =
      row === 4
        ? [0.3, 0.23, 1.04, 0.23, 0.19, 0.21]
        : row === 3
          ? [0.34, ...Array(7).fill(0.174), 0.35, 0.29]
          : row === 2
            ? [0.23, ...Array(10).fill(0.174), 0.29]
            : row === 1
              ? [0.195, ...Array(12).fill(0.163), 0.13]
              : [...Array(12).fill(0.174), 0.24]
    const gap = 0.015,
      span = widths.reduce((a, b) => a + b, 0) + (widths.length - 1) * gap
    let left = -span / 2
    widths.forEach((w, i) => {
      const x = left + w / 2
      const isAccent =
        (row === 0 && i === 0) || (row === 2 && i === widths.length - 1)
      const cap = isAccent ? accent : w > 0.22 && row !== 4 ? mod : keys
      box(x, rowY, z, w, 0.085, 0.139, cap, 0.019, slope)
      const letter =
        row === 4 ? '' : row === 0 ? layout[row][i] : layout[row][i - 1]
      if (letter) pen.fillText(letter, 512 + (x / 2.51) * 1024, 28 + row * 64)
      left += w + gap
    })
  }
  const ink = new THREE.CanvasTexture(legend)
  ink.colorSpace = THREE.SRGBColorSpace
  addMesh(
    new THREE.PlaneGeometry(2.51, 0.765).toNonIndexed(),
    new THREE.MeshBasicMaterial({
      map: ink,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.369,
    1.63,
    -Math.PI / 2 + slope,
  )
  // Cable joins the keyboard to the computer and is visible from the rear.
  const wire = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1, 0.19, 1.25),
    new THREE.Vector3(1.22, 0.09, 1.09),
    new THREE.Vector3(1.27, 0.07, 0.91),
    new THREE.Vector3(1.2, 0.22, 0.78),
  ])
  addMesh(
    new THREE.TubeGeometry(wire, 24, 0.022, 8, false).toNonIndexed(),
    dark,
    0,
    0,
    0,
  )
  for (const [mat, shapes] of parts) {
    const geometry = mergeGeometries(shapes)
    model.add(new THREE.Mesh(geometry, mat))
    shapes.forEach((shape) => shape.dispose())
  }
  return { model, indicator }
}

export function mountComputer(viewer, links, onLoss, enterMonitor) {
  const object = viewer.querySelector('.object')
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setClearColor(0, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.1, 50)
  scene.add(new THREE.HemisphereLight('#fff9e7', '#575d49', 1.8))
  const key = new THREE.DirectionalLight('#fff6e7', 2.9)
  key.position.set(-4, 6, 6)
  const rim = new THREE.DirectionalLight('#dce6c1', 1.2)
  rim.position.set(2, 4, -4)
  scene.add(key, rim)
  const { model, indicator } = buildComputer()
  const unlitIndicator = indicator.color.clone()
  const litIndicator = new THREE.Color('#b8d773')
  const darkGlass = new THREE.Mesh(
    new RoundedBoxGeometry(1.98, 1.27, .012, 2, .006),
    new THREE.MeshBasicMaterial({ color: '#151a15', transparent: true, depthWrite: false }),
  )
  darkGlass.position.set(0, 1.75, .966)
  model.add(darkGlass)
  const desktop = buildDesktop(links)
  const { disk, casing } = buildFloppy()
  model.add(desktop, disk)
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  const events = new AbortController()
  const { signal } = events
  let activeLink = null
  let animation = 0
  const shadowMap = texture(128, 128, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(
      w / 2,
      h / 2,
      4,
      w / 2,
      h / 2,
      w / 2,
    )
    gradient.addColorStop(0, '#000000bc')
    gradient.addColorStop(0.5, '#00000085')
    gradient.addColorStop(1, '#00000000')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
  })
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.7, 4.6),
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0, 0, 0.48)
  scene.add(model, shadow)
  const initialYaw = 0.48,
    initialPitch = 0.265
  let yaw = initialYaw,
    pitch = initialPitch
  const center = new THREE.Vector3(0, 1.29, 0.52)
  function render() {
    camera.position.set(
      center.x + 10 * Math.sin(yaw) * Math.cos(pitch),
      center.y + 10 * Math.sin(pitch),
      center.z + 10 * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(center)
    renderer.render(scene, camera)
  }
  function resize() {
    const w = object.clientWidth,
      h = object.clientHeight
    if (!w || !h) return
    const halfHeight = Math.max(1.98, (2.12 * h) / w)
    camera.top = halfHeight
    camera.bottom = -halfHeight
    camera.left = (-halfHeight * w) / h
    camera.right = -camera.left
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    render()
  }
  object.append(renderer.domElement)
  resize()
  viewer.querySelector('.poster').style.display = 'none'
  const observer = new ResizeObserver(resize)
  observer.observe(object)
  object.setAttribute(
    'aria-label',
    'Wake the retro computer and enter the desktop. Use the arrow keys to rotate or Home to reset.',
  )
  viewer.querySelector('.viewer-foot').hidden = false
  function highlight(link) {
    if (activeLink === link) return
    activeLink = link
    for (const tile of desktop.children) {
      const selected = tile.userData.link === link
      tile.material.color.set(selected ? '#ffffff' : '#d2e1ce')
      tile.scale.setScalar(selected ? 1.045 : 1)
    }
    render()
  }

  function hitAt(event) {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    )
    raycaster.setFromCamera(pointer, camera)
    // The casing occludes the screen when the visitor turns the computer around.
    const hit = raycaster.intersectObjects(
      model.children.filter((child) => child.visible),
      true,
    )[0]
    return hit?.object
  }

  function insertDisk(link) {
    if (darkGlass.material.opacity === 1) return
    cancelAnimationFrame(animation)
    highlight(link)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    casing.material.color.set(link.style.getPropertyValue('--disk').trim())
    disk.visible = true
    const start = performance.now()
    function frame(now) {
      const t = Math.min(1, (now - start) / 380)
      const ease = 1 - (1 - t) ** 2
      disk.position.set(0.52, 0.538 + 0.2 * (1 - ease), 2.15 - 1.65 * ease)
      disk.rotation.x = -0.27 * (1 - ease)
      disk.visible = t < 1
      render()
      if (disk.visible) animation = requestAnimationFrame(frame)
    }
    frame(start)
  }

  for (const link of links) {
    link.addEventListener('pointerenter', () => highlight(link), { signal })
    link.addEventListener('pointerleave', () => highlight(null), { signal })
    link.addEventListener('focus', () => highlight(link), { signal })
    link.addEventListener('blur', () => highlight(null), { signal })
    link.addEventListener(
      'click',
      (e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)
          insertDisk(link)
      },
      { signal },
    )
  }

  renderer.domElement.addEventListener(
    'webglcontextlost',
    () => {
      observer.disconnect()
      events.abort()
      cancelAnimationFrame(animation)
      object.style.cursor = ''
      renderer.domElement.remove()
      onLoss()
    },
    { once: true },
  )

  let tappedObject = null
  let drag = null
  function rotate(dx, dy) {
    yaw -= dx * 0.012
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.009, -0.05, 0.95)
    render()
  }
  function reset() {
    yaw = initialYaw
    pitch = initialPitch
    render()
  }
  object.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return
      tappedObject = null
      object.setPointerCapture(e.pointerId)
      drag = {
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        moved: false,
        hit: hitAt(e),
      }
    },
    { signal },
  )
  object.addEventListener(
    'pointermove',
    (e) => {
      if (!e.isPrimary) return
      if (!drag) {
        const hit = hitAt(e)
        object.style.cursor = hit ? 'pointer' : 'grab'
        highlight(hit?.userData.link ?? null)
        return
      }
      if (
        !drag.moved &&
        Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6
      )
        return
      drag.moved = true
      highlight(null)
      rotate(e.clientX - drag.x, e.clientY - drag.y)
      drag.x = e.clientX
      drag.y = e.clientY
    },
    { signal },
  )
  object.addEventListener(
    'pointerup',
    (e) => {
      if (!e.isPrimary || !drag) return
      const hit = !drag.moved && drag.hit && hitAt(e)
      tappedObject =
        hit && hit.userData.link === drag.hit.userData.link ? hit : null
      drag = null
    },
    { signal },
  )
  // Navigate after the browser finishes the tap, so it cannot click through
  // to a link newly scrolled underneath the visitor's finger.
  object.addEventListener(
    'click',
    (event) => {
      const hit = tappedObject
      tappedObject = null
      if (!hit && event.detail !== 0) return
      const link = hit?.userData.link
      if (link) insertDisk(link)
      enterMonitor(link?.hash.slice(1))
    },
    { signal },
  )
  object.addEventListener(
    'lostpointercapture',
    () => {
      drag = null
    },
    { signal },
  )
  object.addEventListener(
    'pointerleave',
    () => {
      if (!drag) highlight(null)
    },
    { signal },
  )
  object.addEventListener(
    'keydown',
    (e) => {
      const moves = {
        ArrowLeft: [12, 0],
        ArrowRight: [-12, 0],
        ArrowUp: [0, 8],
        ArrowDown: [0, -8],
      }
      if (e.key === 'Home') {
        e.preventDefault()
        reset()
      }
      if (moves[e.key]) {
        e.preventDefault()
        rotate(...moves[e.key])
      }
    },
    { signal },
  )
  viewer.querySelector('.reset').addEventListener('click', reset, { signal })

  return {
    beginFocus() {
      const fromYaw = yaw
      const fromPitch = pitch
      const turn = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      const corners = [
        [-0.99, 1.115],
        [0.99, 1.115],
        [-0.99, 2.385],
        [0.99, 2.385],
      ].map(([x, y]) => new THREE.Vector3(x, y, 0.956))
      const projected = new THREE.Vector3()
      let lastAlignment
      return {
        canvas: renderer.domElement,
        projectScreen(alignment, width, height) {
          if (alignment !== lastAlignment && !signal.aborted) {
            // Use the camera timeline for power as well, including reversals.
            darkGlass.material.opacity = 1 - alignment
            indicator.color.lerpColors(unlitIndicator, litIndicator, alignment)
            yaw = fromYaw - turn * alignment
            pitch = fromPitch * (1 - alignment)
            render()
            lastAlignment = alignment
          }
          let left = Infinity,
            right = -Infinity,
            top = Infinity,
            bottom = -Infinity
          for (const corner of corners) {
            projected.copy(corner).project(camera)
            const x = ((1 + projected.x) * width) / 2
            const y = ((1 - projected.y) * height) / 2
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
          }
          return {
            x: (left + right) / 2,
            y: (top + bottom) / 2,
            width: right - left,
            height: bottom - top,
          }
        },
        restore() {
          darkGlass.material.opacity = 1
          indicator.color.copy(unlitIndicator)
          yaw = fromYaw
          pitch = fromPitch
          if (!signal.aborted) render()
        },
      }
    },
  }
}
