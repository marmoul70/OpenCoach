/**
 * Tendances de l'entraînement sur plusieurs mois (semaine par semaine).
 */

export interface TrendWeek {
  week_start: string
  running_km: number
  elevation_gain_m: number
  running_minutes: number
  total_minutes: number
  sessions: number
  training_load: number | null
  fitness_ctl: number | null
  fatigue_atl: number | null
  resting_hr: number | null
  hrv: number | null
  pace_at_reference_hr: number | null
}

export interface FitnessPoint {
  date: string
  vo2max: number | null
  threshold_pace_seconds_per_km: number | null
}

export interface TrainingTrends {
  weeks: TrendWeek[]
  fitness: FitnessPoint[]
  reference_hr: number
  summary: string[]
}


export async function fetchTrainingTrends(weeks: number): Promise<TrainingTrends> {
  const response = await fetch(`/api/training-stats/trends?${weeks > 0 ? `weeks=${weeks}` : 'all=true'}`)

  if (!response.ok) {
    throw new Error('Impossible de charger les tendances.')
  }

  return response.json()
}


export function formatPace(seconds: number): string {
  const total = Math.round(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}


export function formatWeek(weekStart: string): string {
  return new Date(`${weekStart}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}
