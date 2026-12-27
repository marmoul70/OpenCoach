/** Objectif sans course (`/api/profile/goal`). */

export interface GoalOption {
  key: string
  label: string
  summary: string
  weeks: number | null
  available: boolean
}

export interface TrainingGoal {
  goal: string | null
  label: string | null
  upcoming: string | null
  upcoming_label: string | null
  started_on: string | null
  week: number | null
  weeks: number | null
  finished: boolean
  next_goal: string | null
  next_label: string | null
  primary_race: { id: string, name: string, date: string } | null
  options: GoalOption[]
}

export const GOAL_CHANGED_EVENT = 'opencoach:goal-changed'

export async function fetchGoal(): Promise<TrainingGoal> {
  const response = await fetch('/api/profile/goal', { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`Objectif illisible (${response.status}).`)
  return response.json() as Promise<TrainingGoal>
}

export async function saveGoal(goal: string): Promise<TrainingGoal> {
  const response = await fetch('/api/profile/goal', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ goal }),
  })
  const data = await response.json().catch(() => null) as TrainingGoal & { detail?: string } | null
  if (!response.ok || !data) throw new Error(data?.detail ?? 'Impossible d’enregistrer ton objectif.')
  window.dispatchEvent(new Event(GOAL_CHANGED_EVENT))
  return data
}

/** « Semaine 3 sur 8 », « Semaine 12 », ou rien. */
export function goalWeekText(goal: TrainingGoal): string | null {
  if (goal.week == null) return null
  return goal.weeks ? `Semaine ${goal.week} sur ${goal.weeks}` : `Semaine ${goal.week}`
}
