/** Adresse de la page d'une course : /races/<identifiant>. */

const PREFIX = '/races'

export function isRacesPath(pathname: string): boolean {
  return pathname === PREFIX || pathname.startsWith(`${PREFIX}/`)
}

export function parseRacePath(pathname: string): string | null {
  const parts = pathname.replace(/\/+$/, '').split('/')
  if (parts.length !== 3 || `/${parts[1]}` !== PREFIX || !parts[2]) return null
  try {
    return decodeURIComponent(parts[2])
  } catch {
    return null
  }
}

export function racePath(raceId: string | null): string {
  return raceId ? `${PREFIX}/${encodeURIComponent(raceId)}` : PREFIX
}

/** Ouvre la page d'une course depuis n'importe quel écran. */
export function openRacePage(raceId: string): void {
  window.history.pushState(null, '', racePath(raceId))
  window.dispatchEvent(new PopStateEvent('popstate'))
}
