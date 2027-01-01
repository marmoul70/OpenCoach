/** Page Renfo : historique, renfo de la semaine et régularité (`GET /api/coach/strength/overview`). */

import { fromServer, type ApiResponse } from '../../core/api/types'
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

/** La sortie de la montre associée par l'athlète à une séance faite. */
export interface WeekActivity {
  provider: string
  provider_activity_id: string
  name: string
  minutes: number | null
  average_heart_rate: number | null
  calories: number | null
}

/** Renfo de la semaine en cours : à faire, faite (sortie de la montre si associée) ou pas faite. */
export interface StrengthWeekItem extends StrengthDone {
  status: 'planned' | 'completed' | 'skipped' | 'missed'
  activity: WeekActivity | null
}

export interface StrengthOverview {
  history: StrengthDone[]
  week: StrengthWeekItem[]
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
  const body: ApiResponse<'/api/coach/strength/overview'> = await response.json()
  return fromServer<StrengthOverview>(body)
}
