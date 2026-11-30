import { setupMonitor } from './monitor.js'
import { loadRepositories } from './repositories.js'
import {
  createIcons,
  Download,
  GitFork,
  Wrench,
  PanelsTopLeft,
  Paintbrush,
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
function openDesktop() {
  enterMonitor('desktop')
}

function showPoster() {
  computer = null
  viewer.querySelector('canvas')?.remove()
  viewer.querySelector('.poster').style.display = 'block'
  viewer.querySelector('figcaption').lastChild.textContent = ' Retro desktop'
  viewer.querySelector('.viewer-hint').textContent = 'Click to enter'
  viewer.querySelector('.reset').hidden = true
  viewer.querySelector('.viewer-foot').hidden = false
  pc.setAttribute('aria-label', 'Enter the retro computer')
  pc.disabled = false
  pc.onclick = openDesktop
}
import('./computer.js')
  .then(({ mountComputer }) => {
    computer = mountComputer(viewer, links, showPoster, enterMonitor)
    pc.disabled = false
  })
  .catch(showPoster)
