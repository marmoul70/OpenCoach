/** Adresses de la page Navigation : /navigation, /navigation/new, /navigation/<id>. */

const PREFIX = '/navigation'

export const NEW_ROUTE = 'new'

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
