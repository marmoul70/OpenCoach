/** Séances de souplesse : facultatives, hors charge et hors programme. */

import type { ApiResponse } from '../../core/api/types'
import type { StrengthExercise } from '../training/sessionGuidanceApi'

export interface MobilityRoutine {
  key: string
  name: string
  focus: string
  minutes: number
  exercises: StrengthExercise[]
}

export interface MobilityWeek {
  change_seconds: number
  routines: MobilityRoutine[]
  suggestions: { date: string; routine: string; reason: string }[]
  done: { date: string; routine: string }[]
}

export const MOBILITY_CHANGED = 'opencoach:mobility-changed'

export async function fetchMobility(week?: string): Promise<MobilityWeek> {
  const response = await fetch(`/api/coach/mobility${week ? `?week=${week}` : ''}`)
  if (!response.ok) throw new Error('Impossible de charger les séances de souplesse.')
  const body: ApiResponse<'/api/coach/mobility'> = await response.json()
  return body
}

/** Note la séance à la date d'aujourd'hui. */
export async function saveMobilityDone(routine: string): Promise<void> {
  const response = await fetch('/api/coach/mobility/done', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ routine }),
  })
  if (!response.ok) throw new Error('Impossible d’enregistrer la séance.')
  window.dispatchEvent(new Event(MOBILITY_CHANGED))
}
