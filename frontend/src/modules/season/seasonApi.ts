/** Bilan de saison (année civile). */

export interface SeasonTotals {
  distance_km: number
  elevation_gain_m: number
  minutes: number
  count: number
}

export interface SeasonReview {
  year: number
  totals: SeasonTotals
  previous: SeasonTotals | null
  months: { month: number; label: string; distance_km: number; elevation_gain_m: number }[]
  active_weeks: number
  elapsed_weeks: number
  longest_streak_weeks: number
  records: { label: string; value: string; name: string; day: string }[]
  races: { day: string; name: string; distance_km: number | null; elevation_gain_m: number | null; time_minutes: number | null }[]
  other_minutes: number
  planned_sessions: number
  completed_sessions: number
  headline: string
  highlights: string[]
  advice: string[]
  available_years: number[]
}

export async function fetchSeasonReview(year?: number): Promise<SeasonReview> {
  const query = year ? `?year=${year}` : ''
  const response = await fetch(`/api/season-review${query}`, { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de charger le bilan de saison.')
  return response.json() as Promise<SeasonReview>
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
