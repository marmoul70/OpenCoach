/** Régularité et meilleurs temps de l'année (GET /api/training-stats/…). */

export interface RegularityDay {
  day: string
  load: number
  level: 0 | 1 | 2 | 3
}

export interface Regularity {
  days: RegularityDay[]
  streak_weeks: number
  active_days: number
}

export interface YearBest {
  label: string
  distance_m: number
  duration_seconds: number
  day: string
  activity_id: string
  provider: string
  provider_activity_id: string
  monthly: (number | null)[]
}

export interface BestEfforts {
  year: number
  efforts: YearBest[]
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`Données indisponibles (${response.status}).`)
  return response.json() as Promise<T>
}

export const fetchRegularity = (weeks = 16) => getJson<Regularity>(`/api/training-stats/regularity?weeks=${weeks}`)
export const fetchBestEfforts = () => getJson<BestEfforts>('/api/training-stats/best-efforts')

/** 3:58, 22:31 ou 1:47:12. */
export function formatEffort(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(seconds % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}
