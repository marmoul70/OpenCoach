/** Adresses de la page Navigation : /navigation, /navigation/new, /navigation/suggest, /navigation/<id>. */

const PREFIX = '/navigation'

export const NEW_ROUTE = 'new'
export const SUGGEST_ROUTE = 'suggest'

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
