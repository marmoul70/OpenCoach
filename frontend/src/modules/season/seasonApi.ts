/** Bilan de l'année (année civile). */

export interface SeasonTotals {
  distance_km: number
  elevation_gain_m: number
  minutes: number
  count: number
}

/** Sortie marquante ; `profile` : altitudes allégées, vide sans relevé. */
export interface SeasonRecord {
  label: string
  value: string
  name: string
  day: string
  provider: string
  provider_activity_id: string
  profile?: number[]
}

export interface SeasonMonth {
  month: number
  label: string
  distance_km: number
  elevation_gain_m: number
  minutes: number
  count: number
  previous_distance_km: number | null
  longest: SeasonRecord | null
}

export interface SeasonRace {
  id: string
  status: string
  day: string
  name: string
  distance_km: number | null
  elevation_gain_m: number | null
  time_minutes: number | null
}

export interface SeasonReview {
  year: number
  /** Vrai : année en cours, comparée à la précédente à la même date. */
  in_progress: boolean
  totals: SeasonTotals
  previous: SeasonTotals | null
  months: SeasonMonth[]
  /** Une entrée par semaine de l'année ; null : pas encore commencée. */
  weeks: { monday: string; distance_km: number | null }[]
  cumulative: number[]
  previous_cumulative: number[]
  active_weeks: number
  elapsed_weeks: number
  longest_streak_weeks: number
  streak_start: string | null
  streak_end: string | null
  records: SeasonRecord[]
  races: SeasonRace[]
  sports: { label: string; minutes: number }[]
  planned_sessions: number
  completed_sessions: number
  headline: string
  coach_word: string
  advice: { title: string; text: string }[]
  available_years: number[]
}

export async function fetchSeasonReview(year?: number): Promise<SeasonReview> {
  const query = year ? `?year=${year}` : ''
  const response = await fetch(`/api/season-review${query}`, { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de charger le bilan de l’année.')
  return response.json() as Promise<SeasonReview>
}

/** Envoie le souvenir de l'année à l'adresse du compte ; rend le message à afficher. */
export async function emailSeasonReview(year: number): Promise<string> {
  const response = await fetch(`/api/season-review/email?year=${year}`, { method: 'POST', credentials: 'include' })
  const body = await response.json().catch(() => ({})) as { message?: string, detail?: string }
  if (!response.ok) throw new Error(body.detail ?? 'L’e-mail n’a pas pu partir.')
  return body.message ?? 'E-mail envoyé.'
}

export function formatHours(minutes: number): string {
  const total = Math.round(minutes)
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return hours ? `${hours} h ${String(rest).padStart(2, '0')}` : `${rest} min`
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('fr-FR')
}

export function formatDay(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}
