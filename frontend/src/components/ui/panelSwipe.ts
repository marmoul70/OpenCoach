/**
 * Fermer un panneau d'un geste : vers la droite pour un panneau latéral, vers le bas
 * pour un volet du bas. Le panneau suit le doigt ; lâché assez loin (ou d'un geste
 * vif), il se ferme, sinon il revient. Jamais depuis une carte, un champ, une zone qui
 * défile de côté, ou une zone marquée `data-no-gesture` ; vers le bas seulement si le
 * contenu est déjà tout en haut.
 */

const CLOSE_DISTANCE = 90
const CLOSE_SPEED = 0.6 // px par ms
const START_THRESHOLD = 10

export type SwipeAxis = 'x' | 'y'

function blocked(target: EventTarget | null, axis: SwipeAxis, root: HTMLElement): boolean {
  let node = target instanceof Element ? target : null
  while (node && node !== root) {
    if (node.matches('input, textarea, select, [contenteditable="true"], .leaflet-container, [data-no-gesture]')) return true
    if (node instanceof HTMLElement) {
      const style = window.getComputedStyle(node)
      if (axis === 'x' && /(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) return true
      if (axis === 'y' && /(auto|scroll)/.test(style.overflowY) && node.scrollTop > 0) return true
    }
    node = node.parentElement
  }
  return false
}

/** Pose les écouteurs sur le panneau ; renvoie de quoi les retirer. */
export function attachPanelSwipe(panel: HTMLElement, axis: SwipeAxis, onClose: () => void): () => void {
  let startX = 0
  let startY = 0
  let startTime = 0
  let tracking = false
  let dragging = false
  let offset = 0

  const reset = (animate: boolean) => {
    panel.style.transition = animate ? '' : 'none'
    panel.style.transform = ''
    dragging = false
    tracking = false
    offset = 0
  }

  const start = (event: TouchEvent) => {
    if (event.touches.length !== 1 || blocked(event.target, axis, panel)) return
    startX = event.touches[0].clientX
    startY = event.touches[0].clientY
    startTime = performance.now()
    tracking = true
    dragging = false
  }

  const move = (event: TouchEvent) => {
    if (!tracking) return
    const dx = event.touches[0].clientX - startX
    const dy = event.touches[0].clientY - startY
    const main = axis === 'x' ? dx : dy
    const cross = axis === 'x' ? dy : dx
    if (!dragging) {
      if (Math.abs(main) < START_THRESHOLD && Math.abs(cross) < START_THRESHOLD) return
      // Le geste doit aller franchement dans le bon sens, sinon on laisse défiler.
      if (main <= 0 || Math.abs(main) < Math.abs(cross) * 1.4) {
        tracking = false
        return
      }
      dragging = true
      panel.style.transition = 'none'
    }
    offset = Math.max(0, main)
    panel.style.transform = axis === 'x' ? `translateX(${offset}px)` : `translateY(${offset}px)`
    if (event.cancelable) event.preventDefault()
  }

  const end = () => {
    if (!dragging) {
      tracking = false
      return
    }
    const speed = offset / Math.max(1, performance.now() - startTime)
    const close = offset > CLOSE_DISTANCE || speed > CLOSE_SPEED
    panel.style.transition = ''
    dragging = false
    tracking = false
    offset = 0
    if (!close) {
      panel.style.transform = ''
      return
    }
    // Il part d'où le doigt l'a laissé ; s'il reste ouvert (fermeture refusée), il revient.
    panel.style.transform = axis === 'x' ? 'translateX(100%)' : 'translateY(100%)'
    onClose()
    window.setTimeout(() => { panel.style.transform = '' }, 400)
  }

  panel.addEventListener('touchstart', start, { passive: true })
  panel.addEventListener('touchmove', move, { passive: false })
  panel.addEventListener('touchend', end)
  const cancel = () => reset(true)
  panel.addEventListener('touchcancel', cancel)
  return () => {
    panel.removeEventListener('touchstart', start)
    panel.removeEventListener('touchmove', move)
    panel.removeEventListener('touchend', end)
    panel.removeEventListener('touchcancel', cancel)
    reset(false)
  }
}
