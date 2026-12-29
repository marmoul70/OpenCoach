/**
 * Confort de navigation :
 * - une page ouverte depuis le menu commence en haut (avant, elle gardait la
 *   hauteur de la page d'avant) ;
 * - le retour arrière (ou en avant) remet la page à la hauteur où tu l'avais laissée,
 *   même si son contenu arrive un peu après (essais pendant 1,5 s).
 * La position est gardée par adresse, pendant la visite.
 */

const positions = new Map<string, number>()
const RESTORE_MS = 1500

function currentKey(): string {
  return `${window.location.pathname}${window.location.search}`
}

let tracking = false

/** Suit le défilement de la page affichée (une fois au démarrage). */
export function startScrollMemory(): void {
  if (tracking || typeof window === 'undefined') return
  tracking = true
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  let frame = 0
  window.addEventListener('scroll', () => {
    if (frame) return
    frame = window.requestAnimationFrame(() => {
      frame = 0
      positions.set(currentKey(), window.scrollY)
    })
  }, { passive: true })
}

/** Note la position de la page qu'on quitte (avant de changer d'adresse). */
export function rememberScroll(): void {
  positions.set(currentKey(), window.scrollY)
}

/** Haut de la page, sans animation. */
export function scrollToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
}

/** Remet la hauteur gardée pour l'adresse actuelle, dès que la page est assez haute. */
export function restoreScroll(): void {
  const target = positions.get(currentKey()) ?? 0
  if (target <= 0) {
    scrollToTop()
    return
  }
  const started = performance.now()
  const attempt = () => {
    const room = document.documentElement.scrollHeight - window.innerHeight
    if (room >= target) {
      window.scrollTo({ top: target, left: 0, behavior: 'auto' })
      return
    }
    if (performance.now() - started < RESTORE_MS) window.requestAnimationFrame(attempt)
    else window.scrollTo({ top: room, left: 0, behavior: 'auto' })
  }
  window.requestAnimationFrame(attempt)
}

/** Pour les tests. */
export function forgetScrollPositions(): void {
  positions.clear()
}
