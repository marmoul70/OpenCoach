/**
 * Où une séance est synchronisée (montre COROS, calendrier Intervals.icu) et à quelle heure.
 * Règles pures du badge de synchro, partagé par toutes les pages qui montrent une séance.
 */

import { corosAction, isPendingInProgress } from '../corosAction'
import type { TrainingSession } from '../types'

export type SyncState = 'synced' | 'pending' | 'outdated' | 'check' | 'failed' | 'none'

export interface SyncDestination {
  key: 'coros' | 'intervals'
  name: string
  place: string
  state: SyncState
  /** Heure du dernier envoi réussi (ISO). */
  at?: string
  error?: string
}

export interface SyncSummary {
  state: 'synced' | 'partial' | 'pending' | 'problem' | 'none'
  label: string
}

const STATE_LABELS: Record<SyncState, string> = {
  synced: 'Synchronisée',
  pending: 'Envoi en cours',
  outdated: 'À mettre à jour',
  check: 'Envoi à vérifier',
  failed: 'Échec de l’envoi',
  none: 'Pas encore envoyée',
}

export function stateLabel(state: SyncState): string {
  return STATE_LABELS[state]
}

function corosState(session: TrainingSession): SyncState {
  switch (session.corosSyncStatus) {
    case 'synced': return 'synced'
    case 'failed': return 'failed'
    case 'unknown': return 'check'
    case 'pending': return isPendingInProgress(session) ? 'pending' : 'check'
    default: return 'none'
  }
}

function intervalsState(session: TrainingSession): SyncState | null {
  switch (session.intervalsSyncStatus) {
    case 'synced': return 'synced'
    case 'pending': return 'pending'
    case 'update_required': return 'outdated'
    case 'failed': return 'failed'
    default: return null
  }
}

/** Destinations qui concernent la séance (une séance passée ou faite n'en a plus besoin). */
export function syncDestinations(session: TrainingSession): SyncDestination[] {
  if (session.status !== 'planned' || session.type === 'rest') return []
  const destinations: SyncDestination[] = []
  const watch = corosAction(session)
  if ((watch && !watch.unavailable) || session.corosSyncStatus) {
    destinations.push({
      key: 'coros',
      name: 'COROS',
      place: 'Ta montre',
      state: corosState(session),
      at: session.corosLastSyncedAt,
      error: session.corosSyncStatus === 'failed' ? session.corosSyncError : undefined,
    })
  }
  const intervals = intervalsState(session)
  if (intervals) {
    destinations.push({
      key: 'intervals',
      name: 'Intervals.icu',
      place: 'Ton calendrier (et les montres qui y sont reliées)',
      state: intervals,
      at: session.intervalsLastSyncedAt,
      error: intervals === 'failed' ? session.intervalsSyncError : undefined,
    })
  }
  return destinations
}

export function syncSummary(destinations: SyncDestination[]): SyncSummary {
  const states = destinations.map(destination => destination.state)
  if (states.some(state => state === 'failed' || state === 'check')) return { state: 'problem', label: 'À vérifier' }
  if (states.some(state => state === 'pending' || state === 'outdated')) return { state: 'pending', label: 'En cours' }
  if (states.length && states.every(state => state === 'synced')) return { state: 'synced', label: 'Synchronisée' }
  if (states.some(state => state === 'synced')) return { state: 'partial', label: 'En partie' }
  return { state: 'none', label: 'Pas synchronisée' }
}

const TWO = (value: number) => String(value).padStart(2, '0')

/** « aujourd’hui à 14 h 05 », « hier à 20 h 00 », « le 21 déc. à 20 h 00 ». */
export function syncTime(value: string | undefined, now: Date = new Date()): string | null {
  if (!value) return null
  // Les heures du serveur sont en UTC, parfois sans fuseau.
  const date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`)
  if (Number.isNaN(date.getTime())) return null
  const hour = `${date.getHours()} h ${TWO(date.getMinutes())}`
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (day(date) === day(now)) return `aujourd’hui à ${hour}`
  if (day(date) === day(yesterday)) return `hier à ${hour}`
  const sameYear = date.getFullYear() === now.getFullYear()
  const label = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
  return `le ${label} à ${hour}`
}
