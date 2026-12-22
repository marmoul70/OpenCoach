/**
 * iPhone ou iPad dans le navigateur, pas encore installé : Apple ne permet
 * les notifications qu'à une application ajoutée à l'écran d'accueil.
 */
export function needsIosInstall(
  nav: Navigator & { standalone?: boolean } = navigator,
  matchMedia: (query: string) => { matches: boolean } = window.matchMedia.bind(window),
): boolean {
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent)
    // iPad récent : se présente comme un Mac tactile.
    || (nav.userAgent.includes('Macintosh') && nav.maxTouchPoints > 1)
  if (!ios) return false
  const installed = nav.standalone === true || matchMedia('(display-mode: standalone)').matches
  return !installed
}
