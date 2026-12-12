/**
 * Barre d'onglets décollée sur iPhone : après la fermeture du clavier,
 * Safari laisse parfois la zone visible décalée, et tout ce qui est fixé
 * à l'écran défile alors avec la page jusqu'au redémarrage de l'app.
 * Un défilement minuscule aller-retour l'oblige à se recaler.
 */

const FIELDS = 'input, select, textarea'

/** Décalage resté sans clavier ni zoom volontaire de l'athlète. */
export function isViewportStuck(viewport: Pick<VisualViewport, 'offsetTop' | 'scale'>): boolean {
  return viewport.offsetTop > 1 && viewport.scale < 1.01
}

function realign(): void {
  const viewport = window.visualViewport
  if (!viewport || document.activeElement?.matches(FIELDS) || !isViewportStuck(viewport)) return
  const { scrollX, scrollY } = window
  window.scrollTo(scrollX, scrollY > 0 ? scrollY - 1 : 1)
  window.requestAnimationFrame(() => window.scrollTo(scrollX, scrollY))
}

export function registerViewportGuard(): void {
  // Le clavier met environ 300 ms à se fermer.
  const later = () => window.setTimeout(realign, 350)
  document.addEventListener('focusout', later)
  document.addEventListener('visibilitychange', later)
}
