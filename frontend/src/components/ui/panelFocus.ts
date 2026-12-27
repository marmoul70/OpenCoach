/**
 * Focus d'un panneau ouvert : Tab tourne dans le panneau du dessus, puis dans les
 * messages à l'écran, qui restent joignables.
 */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Zone des messages à l'écran (`ToastProvider`) : reste joignable quand un panneau est ouvert. */
export const TOAST_REGION_ATTRIBUTE = 'data-toast-region'

function focusables(root: Element | null): HTMLElement[] {
  if (!root) return []
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)]
    .filter(item => !item.closest('[hidden], [inert], [aria-hidden="true"]'))
  // Éléments masqués par le style (display: none) écartés ; sans mise en page (tests), on garde tout.
  const shown = items.filter(item => item.getClientRects().length > 0)
  return shown.length > 0 ? shown : items
}

/** Boucle Tab / Maj+Tab sur les éléments du panneau, puis ceux des messages à l'écran. */
export function keepFocusInside(event: KeyboardEvent, panel: HTMLElement | null) {
  if (!panel) return
  const toasts = document.querySelector(`[${TOAST_REGION_ATTRIBUTE}]`)
  const items = [...focusables(panel), ...focusables(toasts)]
  const active = document.activeElement
  const inCycle = panel.contains(active) || Boolean(toasts?.contains(active))
  if (!inCycle) {
    // Focus dans une autre fenêtre posée au-dessus (confirmation, menu « Options ») : on la laisse faire.
    const behind = !active || active === document.body || document.getElementById('root')?.contains(active)
    if (!behind) return
    event.preventDefault()
    ;(items.length ? (event.shiftKey ? items[items.length - 1] : items[0]) : panel).focus({ preventScroll: true })
    return
  }
  if (items.length === 0) {
    event.preventDefault()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}
