import { setupMonitor } from './monitor.js'
import { loadRepositories } from './repositories.js'
import {
  createIcons,
  Download,
  GitFork,
  Wrench,
  PanelsTopLeft,
  Paintbrush,
  Bug,
  MessageSquare,
  Folder,
  UserRound,
  Award,
  Mail,
  Rotate3d,
  RotateCcw,
  ExternalLink,
  Plus,
} from 'lucide'

createIcons({
  icons: {
    Download,
    GitFork,
    Wrench,
    PanelsTopLeft,
    Paintbrush,
    Bug,
    MessageSquare,
    Folder,
    UserRound,
    Award,
    Mail,
    Rotate3d,
    RotateCcw,
    ExternalLink,
    Plus,
  },
})

const links = [...document.querySelectorAll('.disk-link')]
loadRepositories()
document
  .getElementById('retry-feed')
  .addEventListener('click', loadRepositories)

const viewer = document.querySelector('.viewer')
const pc = viewer.querySelector('.object')
let computer
const enterMonitor = setupMonitor(links, () => computer)

// The unlit poster can launch the desktop while WebGL is loading or unavailable.
pc.onclick = () => enterMonitor()
pc.disabled = false

function showPoster() {
  computer = null
  viewer.querySelector('canvas')?.remove()
  viewer.querySelector('.poster').style.display = 'block'
  viewer.querySelector('.viewer-hint').textContent = 'Click to wake'
  viewer.querySelector('.reset').hidden = true
  viewer.querySelector('.viewer-foot').hidden = false
  pc.setAttribute('aria-label', 'Wake the retro computer and enter the desktop')
  pc.onclick = () => enterMonitor()
}
import('./computer.js')
  .then(({ mountComputer }) => {
    computer = mountComputer(viewer, links, showPoster, enterMonitor)
    pc.onclick = null
  })
  .catch(showPoster)
