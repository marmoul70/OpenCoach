/** Résultat d'une course (terminée, abandon DNF, pas de départ DNS) : règles pures. */

import type { RaceWritePayload } from '../../../core/races/api'
import type { Race, RaceActivityCandidate } from '../types'
import { sportFamily } from '../../activities/ActivityPage/sport'
import { toRaceWritePayload, type ResultStatus } from './utils'


export interface OutcomeDraft {
  status: ResultStatus
  /** Sortie associée ; null = résultat noté à la main. */
  activityId: string | null
  distance: string
  elevation: string
  hours: string
  minutes: string
  ranking: string
  notes: string
}

export function parseNumber(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value.trim().replace(',', '.'))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

/** « 6 » et « 42 » → 402 minutes ; rien si les deux cases sont vides. */
export function minutesFrom(hours: string, minutes: string): number | undefined {
  const h = parseNumber(hours)
  const m = parseNumber(minutes)
  if (h === undefined && m === undefined) return undefined
  const total = Math.round((h ?? 0) * 60 + (m ?? 0))
  return total > 0 ? total : undefined
}

/** 402 → ['6', '42']. */
export function splitMinutes(total: number | undefined): [string, string] {
  return total ? [String(Math.floor(total / 60)), String(total % 60).padStart(2, '0')] : ['', '']
}

function text(value: number | undefined): string {
  return value === undefined ? '' : String(value).replace('.', ',')
}

export function outcomeDraft(race: Race, status?: ResultStatus): OutcomeDraft {
  const [hours, minutes] = splitMinutes(race.actualTimeMinutes)
  return {
    status: status ?? (race.status === 'planned' ? 'completed' : race.status),
    activityId: race.activityId ?? null,
    distance: text(race.actualDistanceKm),
    elevation: text(race.actualElevationGainM),
    hours,
    minutes,
    ranking: text(race.ranking),
    notes: race.notes ?? '',
  }
}

/** Part de la distance à partir de laquelle une sortie ressemble à la course. */
const LIKELY_SHARE = 0.7

/** La seule sortie à pied du jour assez longue est cochée d'office ; sinon, l'athlète choisit. */
export function suggestedActivity(race: Race, candidates: RaceActivityCandidate[]): string | null {
  if (race.activityId) return race.activityId
  if (race.status !== 'planned') return null
  const likely = candidates.filter(activity => (
    ['run', 'trail'].includes(sportFamily(activity.sportType))
    && (activity.distanceM ?? 0) / 1000 >= race.distanceKm * LIKELY_SHARE
  ))
  return likely.length === 1 ? likely[0].id : null
}

export function outcomePayload(race: Race, draft: OutcomeDraft): RaceWritePayload {
  const started = draft.status !== 'not_participated'
  // Avec une sortie associée, ses chiffres font foi : rien n'est gardé de la saisie à la main.
  const manual = started && !draft.activityId
  return {
    ...toRaceWritePayload(race),
    status: draft.status,
    activityId: started ? draft.activityId ?? undefined : undefined,
    actualDistanceKm: manual ? parseNumber(draft.distance) : undefined,
    actualElevationGainM: manual ? parseNumber(draft.elevation) : undefined,
    actualTimeMinutes: manual ? minutesFrom(draft.hours, draft.minutes) : undefined,
    ranking: draft.status === 'completed' ? rankingOf(draft.ranking) : undefined,
    notes: draft.notes.trim(),
  }
}

function rankingOf(value: string): number | undefined {
  const parsed = parseNumber(value)
  return parsed !== undefined && parsed >= 1 ? Math.round(parsed) : undefined
}

/** La course redevient « à venir » : plus aucun résultat. */
export function clearedPayload(race: Race): RaceWritePayload {
  return {
    ...toRaceWritePayload(race),
    status: 'planned',
    activityId: undefined,
    actualDistanceKm: undefined,
    actualElevationGainM: undefined,
    actualTimeMinutes: undefined,
    ranking: undefined,
  }
}
