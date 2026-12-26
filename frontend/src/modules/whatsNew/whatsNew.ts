/** Règles pures de « Quoi de neuf » : versions pas encore vues sur cet appareil. */

import type { Release } from './releases'

export const SEEN_KEY = 'opencoach.whatsNew.seen'

/** -1, 0 ou 1 : « 1.104.10 » vient après « 1.104.9 ». */
export function compareVersions(left: string, right: string): number {
  const a = left.split('.').map(Number)
  const b = right.split('.').map(Number)
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

/**
 * Versions plus récentes que la dernière vue. Première visite sur l'appareil
 * (rien de noté) : rien à montrer, un nouveau venu n'a pas besoin de l'historique.
 */
export function unseenReleases(releases: Release[], seen: string | null): Release[] {
  if (!seen) return []
  return releases.filter(release => compareVersions(release.version, seen) > 0)
}

export function latestVersion(releases: Release[]): string | null {
  return releases.reduce<string | null>(
    (best, release) => (best === null || compareVersions(release.version, best) > 0 ? release.version : best),
    null,
  )
}

/** « 26 décembre » */
export function releaseDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}
