/**
 * Gestes d'une vraie application, seulement une fois OpenCoach installé sur
 * l'écran d'accueil d'un téléphone (dans le navigateur, Safari et Chrome ont
 * déjà les leurs) :
 * - tirer la page vers le bas, tout en haut : rafraîchir (`APP_REFRESH_EVENT`) ;
 * - glisser depuis le bord gauche : revenir à l'écran précédent (l'iPhone
 *   n'offre pas ce geste à une application web installée).
 * Jamais quand un panneau est ouvert, ni sur une carte ou un champ.
 */

export const APP_REFRESH_EVENT = 'opencoach:refresh'

const PULL_TRIGGER = 64
const PULL_MAX = 96
const EDGE = 22
const BACK_TRIGGER = 90
const IGNORED = '.leaflet-container, input, textarea, select, [contenteditable="true"], [data-no-gesture]'

export function isInstalledOnPhone(
  nav: Navigator & { standalone?: boolean } = navigator,
  matchMedia: (query: string) => { matches: boolean } = window.matchMedia.bind(window),
): boolean {
  const standalone = nav.standalone === true || matchMedia('(display-mode: standalone)').matches
  return standalone && matchMedia('(pointer: coarse)').matches
}

/** Distance tirée → décalage affiché (résistance, comme une appli). */
export function pullOffset(distance: number): number {
  if (distance <= 0) return 0
  return Math.min(PULL_MAX, distance * 0.5)
}

export function pullReady(distance: number): boolean {
  return pullOffset(distance) >= PULL_TRIGGER
}

/** Un glissement compte comme « retour » s'il est franc et presque horizontal. */
export function isBackSwipe(dx: number, dy: number): boolean {
  return dx >= BACK_TRIGGER && Math.abs(dy) < dx * 0.6
}

function blocked(target: EventTarget | null): boolean {
  if (document.querySelector('[aria-modal="true"]')) return true
  return target instanceof Element && target.closest(IGNORED) !== null
}

function indicator(className: string, svg: string): HTMLDivElement {
  const element = document.createElement('div')
  element.className = className
  element.setAttribute('aria-hidden', 'true')
  element.innerHTML = svg
  document.body.appendChild(element)
  return element
}

const REFRESH_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>'
const BACK_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>'

let installed = false

export function installAppGestures(): void {
  if (installed || typeof window === 'undefined' || !isInstalledOnPhone()) return
  installed = true
  document.documentElement.classList.add('oc-installed')

  const pull = indicator('oc-pull', REFRESH_SVG)
  const back = indicator('oc-edge-back', BACK_SVG)
  let mode: 'pull' | 'back' | null = null
  let startX = 0
  let startY = 0
  let dx = 0
  let dy = 0

  function reset() {
    mode = null
    pull.style.transform = ''
    pull.style.opacity = ''
    pull.classList.remove('oc-pull-ready')
    back.style.transform = ''
    back.style.opacity = ''
  }

  window.addEventListener('touchstart', event => {
    if (event.touches.length !== 1 || blocked(event.target)) return
    const touch = event.touches[0]
    startX = touch.clientX
    startY = touch.clientY
    dx = 0
    dy = 0
    if (startX <= EDGE) mode = 'back'
    else if (window.scrollY <= 0) mode = 'pull'
    else mode = null
  }, { passive: true })

  window.addEventListener('touchmove', event => {
    if (!mode) return
    const touch = event.touches[0]
    dx = touch.clientX - startX
    dy = touch.clientY - startY
    if (mode === 'pull') {
      if (window.scrollY > 0 || dy <= 0 || Math.abs(dx) > dy) { reset(); return }
      const offset = pullOffset(dy)
      pull.style.opacity = String(Math.min(1, offset / 40))
      pull.style.transform = `translate(-50%, ${offset}px) rotate(${offset * 4}deg)`
      pull.classList.toggle('oc-pull-ready', pullReady(dy))
    } else {
      const progress = Math.max(0, Math.min(1, dx / BACK_TRIGGER))
      back.style.opacity = String(progress)
      back.style.transform = `translate(${progress * 28}px, -50%) scale(${0.7 + progress * 0.3})`
    }
  }, { passive: true })

  window.addEventListener('touchend', () => {
    if (mode === 'pull' && pullReady(dy)) {
      pull.classList.add('oc-pull-spin')
      window.dispatchEvent(new Event(APP_REFRESH_EVENT))
      window.setTimeout(() => { pull.classList.remove('oc-pull-spin'); reset() }, 700)
      mode = null
      return
    }
    if (mode === 'back' && isBackSwipe(dx, dy) && window.location.pathname !== '/') {
      window.history.back()
    }
    reset()
  }, { passive: true })

  window.addEventListener('touchcancel', reset, { passive: true })
}

/** Barre d'état du téléphone à la couleur de la page (thème clair ou sombre choisi). */
export function syncThemeColor(): void {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--oc-page').trim()
  if (!color) return
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.remove())
  const meta = document.createElement('meta')
  meta.name = 'theme-color'
  meta.content = color
  document.head.appendChild(meta)
}
