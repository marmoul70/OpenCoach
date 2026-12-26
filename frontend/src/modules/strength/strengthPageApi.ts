/** Page Renfo : historique, séances à venir et régularité (`GET /api/coach/strength/overview`). */

import type { StrengthExercise } from '../training/sessionGuidanceApi'

export interface StrengthDone {
  key: string
  date: string
  title: string
  /** programme = renfo du Plan, extra = séance en plus du Plan, carte = séance à la carte faite en guidé. */
  kind: 'programme' | 'extra' | 'carte'
  session_id: string | null
  minutes: number | null
  exercises: StrengthExercise[]
  warmup: StrengthExercise[]
}

export interface StrengthOverview {
  history: StrengthDone[]
  upcoming: StrengthDone[]
  stats: {
    month: number
    last_30_days: number
    last_done_on: string | null
    weeks: { week_start: string, count: number }[]
  }
}

export async function fetchStrengthOverview(): Promise<StrengthOverview> {
  const response = await fetch('/api/coach/strength/overview', { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de lire ton renfo.')
  return await response.json() as StrengthOverview
}
