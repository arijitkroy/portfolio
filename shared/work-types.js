// Shared with the browser so older saved catalogues can still be filtered offline.
const signals = new Map([
  [
    'AI & machine learning',
    /\b(ai|ml|llms?|machine learning|deep learning|neural|inference|transformers?|llama\w*|gpt|deepfake|recommendation|recommender|classification)\b/g,
  ],
  [
    'Networking',
    /\b(network(?:ing|s)?|wireless|sockets?|websockets?|proxy|vpn|tcp|udp|routing|dns|packet|p2p|vanet)\b/g,
  ],
  [
    'Systems & infrastructure',
    /\b(infrastructure|operating systems?|kernel|kubernetes|docker|devops|serverless|cloud infrastructure|distributed systems?|virtualization|uptime|gitops)\b/g,
  ],
  [
    'Security & privacy',
    /\b(security|privacy|cryptography|encryption|ctfs?|cybersecurity|forensics?|intrusion|authentication|malware)\b/g,
  ],
  [
    'Hardware & embedded',
    /\b(hardware|embedded|firmware|arduino|esp32|raspberry pi|iot|infrared|microcontrollers?|fpga)\b/g,
  ],
  [
    'Blockchain',
    /\b(blockchain|bitcoin|web3|ethereum|solidity|smart contracts?|utxo|defi)\b/g,
  ],
  [
    'Graphics & games',
    /\b(graphics|games?|gaming|ray tracing|shaders?|rendering|particle simulation|image upscal\w*|3d)\b/g,
  ],
  [
    'Data & analytics',
    /\b(analytics|visualization|data analysis|data science|statistics|etl|data pipelines?|datasets?)\b/g,
  ],
  [
    'Developer tools',
    /\b(cli|command line|sdk|compiler|debugger|developer tools?|linter|code generator|automation)\b/g,
  ],
  [
    'Coursework & algorithms',
    /\b(coursework|algorithms?|dsa|leetcode|neetcode|semesters?|\d+(?:nd|rd|th)\s?sem|assignments?|competitive programming)\b/g,
  ],
  [
    'Web & mobile apps',
    /\b(web|websites?|webapps?|apps?|android|ios|frontend|react|nextjs|dashboard|portfolio|portal)\b/g,
  ],
])

export const workTypes = [...signals.keys(), 'Other projects']

export function inferWorkType({ name, topics = [], description }) {
  const normalize = (text) =>
    (text || '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[-_]/g, ' ')
      .toLowerCase()
  const title = normalize(name)
  const tags = normalize((topics || []).join(' '))
  const summary = normalize(description)
  let bestScore = 0
  let best = 'Other projects'
  for (const [type, keywords] of signals) {
    const score =
      4 * (title.match(keywords) || []).length +
      3 * (tags.match(keywords) || []).length +
      (summary.match(keywords) || []).length
    if (score > bestScore) {
      bestScore = score
      best = type
    }
  }
  return best
}
