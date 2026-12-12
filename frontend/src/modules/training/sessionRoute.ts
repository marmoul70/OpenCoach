/** Adresse de la page d'une séance : /training/<identifiant>. */

const PREFIX = '/training'

export function isTrainingPath(pathname: string): boolean {
  return pathname === PREFIX || pathname.startsWith(`${PREFIX}/`)
}

export function parseSessionPath(pathname: string): string | null {
  const parts = pathname.replace(/\/+$/, '').split('/')
  if (parts.length !== 3 || `/${parts[1]}` !== PREFIX || !parts[2]) return null
  try {
    return decodeURIComponent(parts[2])
  } catch {
    return null
  }
}

/** Séance visée par une adresse, y compris les anciens liens `?session=`. */
export function sessionFromLocation(location: Pick<Location, 'pathname' | 'search'>): string | null {
  return parseSessionPath(location.pathname)
    ?? new URLSearchParams(location.search).get('session')
}

export function sessionPath(sessionId: string | null): string {
  return sessionId ? `${PREFIX}/${encodeURIComponent(sessionId)}` : PREFIX
}

/** Ouvre la page d'une séance (ou le plan) depuis n'importe quel écran. */
export function openSessionPage(sessionId: string | null): void {
  window.history.pushState(null, '', sessionPath(sessionId))
  window.dispatchEvent(new PopStateEvent('popstate'))
}
