/** Adresse de la page d'une sortie : /activities/<fournisseur>/<identifiant>. */
export interface ActivityRef {
  provider: string
  providerActivityId: string
}

const PREFIX = '/activities'

export function isActivitiesPath(pathname: string): boolean {
  return pathname === PREFIX || pathname.startsWith(`${PREFIX}/`)
}

export function parseActivityPath(pathname: string): ActivityRef | null {
  const parts = pathname.replace(/\/+$/, '').split('/')
  if (parts.length !== 4 || `/${parts[1]}` !== PREFIX || !parts[2] || !parts[3]) return null
  try {
    return {
      provider: decodeURIComponent(parts[2]),
      providerActivityId: decodeURIComponent(parts[3]),
    }
  } catch {
    return null
  }
}

export function activityPath(activity: ActivityRef | null): string {
  if (!activity) return PREFIX
  return `${PREFIX}/${encodeURIComponent(activity.provider)}/${encodeURIComponent(activity.providerActivityId)}`
}
