/** Adresses de la page Navigation : /navigation, /navigation/new, /navigation/suggest, /navigation/climbs, /navigation/<id>. */

const PREFIX = '/navigation'

export const NEW_ROUTE = 'new'
export const SUGGEST_ROUTE = 'suggest'
export const CLIMBS_ROUTE = 'climbs'

/** Pages d'outils, qui ne sont pas des parcours enregistrés. */
export const TOOL_ROUTES = new Set([SUGGEST_ROUTE, CLIMBS_ROUTE])

export function isNavigationPath(pathname: string): boolean {
  return pathname === PREFIX || pathname.startsWith(`${PREFIX}/`)
}

export function parseNavigationPath(pathname: string): string | null {
  const parts = pathname.replace(/\/+$/, '').split('/')
  return parts.length === 3 && `/${parts[1]}` === PREFIX && parts[2] ? parts[2] : null
}

export function navigationPath(routeId: string | null): string {
  return routeId ? `${PREFIX}/${routeId}` : PREFIX
}

/** Ouvre un parcours enregistré, depuis n'importe quel écran. */
export function openSavedRoute(routeId: string): void {
  window.history.pushState(null, '', navigationPath(routeId))
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Ouvre la recherche de parcours pour une séance, depuis n'importe quel écran. */
export function openRouteSuggestion(sessionId: string): void {
  window.history.pushState(null, '', `${navigationPath(SUGGEST_ROUTE)}?for=${encodeURIComponent(sessionId)}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Ouvre « Trouver une pente », pour une séance de côte ou sans séance. */
export function openSlopeFinder(sessionId?: string): void {
  const query = sessionId ? `?for=${encodeURIComponent(sessionId)}` : ''
  window.history.pushState(null, '', `${navigationPath(CLIMBS_ROUTE)}${query}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Ouvre la trace d'une course dans l'éditeur, pour y poser des repères ; l'enregistrement met la course à jour. */
export function openRaceCourseEditor(raceId: string): void {
  window.history.pushState(null, '', `${navigationPath(NEW_ROUTE)}?race=${encodeURIComponent(raceId)}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
