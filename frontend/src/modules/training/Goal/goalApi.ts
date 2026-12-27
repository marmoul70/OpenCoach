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
  primary_race: { id: string, name: string, date: string, time_trial: boolean } | null
  /** Chrono de l'objectif 5 km / 10 km (à venir ou couru). */
  time_trial: { id: string, name: string, date: string, distance_km: number, status: string } | null
  /** Objectif 5 km / 10 km dont le chrono a été supprimé. */
  time_trial_missing: boolean
  /** Chrono couru : temps et VMA qu'il donne (jamais appliquée seule). */
  chrono: { distance_km: number, time_minutes: number, vma: number | null, current_vma: number | null, applied: boolean } | null
  planning_warning: string | null
  options: GoalOption[]
}

/** Objectifs qui créent un chrono en solo. */
export const RACE_GOALS = new Set(['race_5k', 'race_10k'])

export const GOAL_CHANGED_EVENT = 'opencoach:goal-changed'

export async function fetchGoal(): Promise<TrainingGoal> {
  const response = await fetch('/api/profile/goal', { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`Objectif illisible (${response.status}).`)
  return response.json() as Promise<TrainingGoal>
}

export async function saveGoal(goal: string, date?: string): Promise<TrainingGoal> {
  const response = await fetch('/api/profile/goal', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(date ? { goal, date } : { goal }),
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

/** VMA du profil mise à celle du chrono : seulement au toucher de l'athlète. */
export async function applyChronoVma(): Promise<TrainingGoal> {
  const response = await fetch('/api/profile/goal/chrono-vma', { method: 'POST', credentials: 'same-origin' })
  const data = await response.json().catch(() => null) as TrainingGoal & { detail?: string } | null
  if (!response.ok || !data) throw new Error(data?.detail ?? 'Impossible de mettre à jour ta VMA.')
  window.dispatchEvent(new Event(GOAL_CHANGED_EVENT))
  return data
}

/** « dim. 28 févr. » */
export function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** « 22:00 », « 1 h 05 » */
export function chronoTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

/** « 14,6 km/h » */
export function kmh(value: number): string {
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km/h`
}
