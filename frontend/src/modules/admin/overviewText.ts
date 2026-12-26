/** Textes purs de la vue d'ensemble de l'Administration. */

import type { OverviewAccount, WatchState } from './overviewApi'

const DAY = 24 * 60 * 60 * 1000

function daysBetween(from: string, to: Date): number {
  const [year, month, day] = from.split('-').map(Number)
  const start = Date.UTC(year, month - 1, day)
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate())
  return Math.round((end - start) / DAY)
}

/** « Aujourd'hui », « Hier », « Il y a 5 jours », « Il y a 3 semaines », « Jamais ». */
export function lastSeenLabel(lastSeen: string | null, today: Date): string {
  if (!lastSeen) return 'Jamais venu'
  const days = daysBetween(lastSeen, today)
  if (days <= 0) return 'Vu aujourd’hui'
  if (days === 1) return 'Vu hier'
  if (days < 14) return `Vu il y a ${days} jours`
  if (days < 60) return `Vu il y a ${Math.floor(days / 7)} semaines`
  return `Vu il y a ${Math.floor(days / 30)} mois`
}

export const WATCH_LABELS: Record<WatchState, string> = {
  linked: 'Montre reliée',
  stalled: 'Montre sans synchro',
  none: 'Pas de montre',
}

export function seenWithin(account: OverviewAccount, days: number, today: Date): boolean {
  return account.last_seen_on !== null && daysBetween(account.last_seen_on, today) < days
}

export interface AccountCounts {
  active: number
  seenThisWeek: number
  linked: number
  stalled: number
  neverCame: number
}

export function accountCounts(accounts: OverviewAccount[], today: Date): AccountCounts {
  const active = accounts.filter(account => account.active)
  return {
    active: active.length,
    seenThisWeek: active.filter(account => seenWithin(account, 7, today)).length,
    linked: active.filter(account => account.watch === 'linked').length,
    stalled: active.filter(account => account.watch === 'stalled').length,
    neverCame: active.filter(account => account.last_seen_on === null).length,
  }
}

/** Synchro arrêtée d'abord (à régler), puis les plus récemment vus, les jamais venus, les comptes désactivés. */
export function sortedAccounts(accounts: OverviewAccount[]): OverviewAccount[] {
  const rank = (account: OverviewAccount) => (!account.active ? 3 : account.watch === 'stalled' ? 0 : account.last_seen_on === null ? 2 : 1)
  return [...accounts].sort((left, right) =>
    rank(left) - rank(right)
    || (right.last_seen_on ?? '').localeCompare(left.last_seen_on ?? '')
    || left.name.localeCompare(right.name, 'fr'),
  )
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`
}
