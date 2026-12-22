/** Forme prévue jusqu'au matin d'une course (serveur : /api/training-stats/form-projection). */

export interface FormPoint {
  day: string
  ctl: number
  atl: number
  tsb: number
  projected: boolean
}

export interface FormProjection {
  race_id: string
  race_name: string
  race_date: string
  primary: boolean
  start_day: string
  /** Absent d'une réponse ancienne : le dernier relevé fait foi. */
  today?: string
  ctl_now: number
  atl_now: number
  tsb_now: number
  ctl_race: number
  atl_race: number
  tsb_race: number
  level: 'good' | 'fresh' | 'tired' | 'too_fresh'
  title: string
  text: string
  points: FormPoint[]
  other_races: Array<{ date: string, name: string }>
  absences: Array<{ start: string, end: string }>
}

export async function fetchFormProjection(raceId?: string): Promise<FormProjection | null> {
  const query = raceId ? `?race_id=${encodeURIComponent(raceId)}` : ''
  const response = await fetch(`/api/training-stats/form-projection${query}`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Forme prévue indisponible.')
  return (await response.json()) as FormProjection | null
}
