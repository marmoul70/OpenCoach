/**
 * Une seule synchro, quelle que soit la montre : OpenCoach interroge chaque
 * compte relié (COROS directement, Garmin, Suunto, Polar… par Intervals.icu).
 * L'athlète n'a pas à savoir par où passent ses données.
 */

import { fetchIntervalsConnection, syncIntervals } from './api'
import { fetchCorosConnection, syncCorosHistory } from './coros'

export interface WatchSyncState {
  /** Au moins un compte relié : sinon, pas de bouton. */
  linked: boolean
  /** Dernière synchro, tous comptes confondus. */
  lastSyncedAt: Date | null
}

export async function fetchWatchSyncState(): Promise<WatchSyncState> {
  const [coros, intervals] = await Promise.all([
    fetchCorosConnection().catch(() => null),
    fetchIntervalsConnection().catch(() => null),
  ])
  const corosLinked = Boolean(coros?.connected && coros.enabled)
  const intervalsLinked = Boolean(intervals?.enabled && intervals.api_key_configured)
  const dates = [corosLinked ? coros?.last_synced_at : null, intervalsLinked ? intervals?.last_synced_at : null]
    .filter((value): value is string => Boolean(value))
    .map(value => parseUtcTimestamp(value))
    .filter((value): value is Date => value !== null)
  const lastSyncedAt = dates.length ? new Date(Math.max(...dates.map(date => date.getTime()))) : null
  return { linked: corosLinked || intervalsLinked, lastSyncedAt }
}

/**
 * Synchronise tous les comptes reliés. Rend un message pour l'athlète ;
 * échoue seulement si aucun compte n'a pu être lu.
 */
export async function syncWatch(): Promise<string> {
  const [coros, intervals] = await Promise.all([
    fetchCorosConnection().catch(() => null),
    fetchIntervalsConnection().catch(() => null),
  ])
  const jobs: Promise<string[]>[] = []
  if (coros?.connected && coros.enabled) jobs.push(syncCorosHistory().then(result => result.skipped))
  if (intervals?.enabled && intervals.api_key_configured) jobs.push(syncIntervals(7).then(() => []))
  if (jobs.length === 0) throw new Error('Aucune montre reliée : branche-la dans Réglages.')
  const results = await Promise.allSettled(jobs)
  const done = results.filter((result): result is PromiseFulfilledResult<string[]> => result.status === 'fulfilled')
  if (done.length === 0) {
    const failure = results[0] as PromiseRejectedResult
    throw failure.reason instanceof Error ? failure.reason : new Error('Synchro impossible.')
  }
  const skipped = done.flatMap(result => result.value)
  if (done.length < results.length) return 'Une partie seulement est à jour : réessaie dans quelques minutes.'
  return skipped.length ? `Données reçues, sauf : ${skipped.join(', ')}.` : 'Tes données santé et tes sorties sont à jour.'
}

/** Heure UTC enregistrée sans fuseau par le serveur : on remet le « Z » avant de la lire. */
export function parseUtcTimestamp(value: string): Date | null {
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}
