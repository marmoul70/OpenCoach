/**
 * Envoie au journal (Administration → Journal) les erreurs de l'interface.
 *
 * Une même erreur n'est envoyée qu'une fois par ouverture de l'app, avec un
 * plafond ; les coupures de réseau et le bruit du navigateur sont ignorés.
 */

const MAX_REPORTS = 20

const NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /AbortError|aborted|annul/i,
]
/** Coupure de réseau : normale en déplacement, l'app a son bandeau hors ligne. */
const NETWORK = /^(TypeError: )?(Failed to fetch|Load failed|NetworkError.*|The network connection was lost\.?|The Internet connection appears to be offline\.?)$/i

const sent = new Set<string>()
let build = ''


export function describeError(reason: unknown): { message: string, stack: string } {
  if (reason instanceof Error) {
    return { message: `${reason.name}: ${reason.message}`, stack: reason.stack ?? '' }
  }
  return { message: typeof reason === 'string' ? reason : 'Erreur sans message', stack: '' }
}


export function isNoise(message: string): boolean {
  return NETWORK.test(message.trim()) || NOISE.some(pattern => pattern.test(message))
}


/**
 * Après une mise à jour, l'app restée ouverte demande un fichier de page de
 * l'ancienne version, qui n'existe plus : il suffit de recharger.
 */
export function isOutdatedPage(message: string): boolean {
  return /dynamically imported module|Importing a module script failed|valid JavaScript MIME type|Unable to preload CSS/i.test(message)
}


/** Cloudflare ajoute à la page un script de détection de robots, bloqué sans effet pour l'app. */
function isCloudflareScript(event: SecurityPolicyViolationEvent): boolean {
  return event.blockedURI === 'inline'
    && event.effectiveDirective.startsWith('script-src')
    && [...document.querySelectorAll('script:not([src])')]
      .some(script => script.textContent?.includes('/cdn-cgi/challenge-platform/'))
}


export function describeDevice(): string {
  const agent = navigator.userAgent
  const device = /iPhone/.test(agent) ? 'iPhone'
    : /iPad/.test(agent) ? 'iPad'
      : /Android/.test(agent) ? 'Android'
        : 'Ordinateur'
  const browser = /Edg\//.test(agent) ? 'Edge'
    : /Firefox|FxiOS/.test(agent) ? 'Firefox'
      : /Chrome|CriOS/.test(agent) ? 'Chrome'
        : /Safari/.test(agent) ? 'Safari' : 'autre navigateur'
  const installed = typeof window.matchMedia === 'function'
    && window.matchMedia('(display-mode: standalone)').matches
  return [
    device,
    browser,
    installed ? 'application installée' : 'navigateur',
    `${window.innerWidth} × ${window.innerHeight}`,
  ].join(', ')
}


export function reportProblem(message: string, stack = ''): void {
  const key = `${window.location.pathname}|${message}`
  if (isNoise(message) || sent.has(key) || sent.size >= MAX_REPORTS) return
  sent.add(key)
  void fetch('/api/problems/browser', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    keepalive: true,
    body: JSON.stringify({
      message: message.slice(0, 1000) || 'Erreur sans message',
      page: window.location.pathname.slice(0, 200),
      stack: stack.slice(0, 8000),
      device: describeDevice().slice(0, 200),
      build,
    }),
  }).catch(() => {
    // Hors ligne : rien à faire, et surtout pas d'erreur en boucle.
  })
}


export function registerProblemReporter(): void {
  window.addEventListener('error', event => {
    const { message, stack } = event.error
      ? describeError(event.error)
      : { message: event.message, stack: `${event.filename}:${event.lineno}` }
    if (message) reportProblem(message, stack)
  })
  window.addEventListener('unhandledrejection', event => {
    const { message, stack } = describeError(event.reason)
    reportProblem(message, stack)
  })
  document.addEventListener('securitypolicyviolation', event => {
    // Les extensions du navigateur injectent leurs propres scripts.
    if (/extension/.test(`${event.blockedURI} ${event.sourceFile}`)) return
    if (isCloudflareScript(event)) return
    const blocked = event.blockedURI.split('?')[0]
    reportProblem(`Contenu bloqué par la CSP : ${event.effectiveDirective} ${blocked}`, event.sourceFile)
  })
  void fetch('/version.json', { cache: 'no-store' })
    .then(response => response.json())
    .then((data: { version?: string, commit?: string }) => {
      build = [data.version, data.commit].filter(Boolean).join('-').slice(0, 60)
    })
    .catch(() => {
      // Serveur de développement : pas de fichier de version.
    })
}


/** Pour les tests. */
export function resetProblemReporter(): void {
  sent.clear()
}
