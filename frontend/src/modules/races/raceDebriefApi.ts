/**
 * Bilan d'une course terminée.
 */

import type { CourseSectionKind } from './raceCourseApi'

export interface RaceDebriefSection {
  index: number
  kind: CourseSectionKind
  start_km: number
  end_km: number
  planned_minutes: number
  actual_minutes: number
  delta_minutes: number
}

export interface RaceDebriefTerrain {
  kind: CourseSectionKind
  planned_minutes: number
  actual_minutes: number
  delta_minutes: number
}

export interface RaceDebriefAidStop {
  name: string
  km: number
  minutes: number
}

export interface RaceDebrief {
  race_id: string
  status: 'completed' | 'abandoned'
  /** Distance réellement parcourue. */
  distance_km: number | null
  verdict: 'ahead' | 'on_target' | 'behind' | null
  headline: string
  race_minutes: number | null
  target_minutes: number | null
  estimated_time_min_minutes: number | null
  estimated_time_max_minutes: number | null
  delta_target_minutes: number | null
  stop_minutes: number | null
  sections: RaceDebriefSection[]
  pacing: {
    first_half_minutes: number
    second_half_minutes: number
    split_ratio: number
    planned_split_ratio: number | null
  } | null
  highlights: string[]
  /** Écart au plan par terrain et arrêts aux ravitos (absents des anciens bilans). */
  terrain?: RaceDebriefTerrain[]
  aid_stops?: RaceDebriefAidStop[]
  /** Lecture de la sortie associée : intensité, dérive, cadence, ressenti. */
  activity_notes?: string[]
  recovery: {
    easy_days: number
    intensity_from: string
    items: string[]
  } | null
  next_race: {
    id: string
    name: string
    date: string
    estimated_time_min_minutes: number | null
    estimated_time_max_minutes: number | null
    target_time_minutes: number | null
    verdict: 'realistic' | 'ambitious' | 'comfortable' | null
  } | null
}


export async function fetchRaceDebrief(
  raceId: string,
): Promise<RaceDebrief> {
  const response = await fetch(`/api/races/${raceId}/debrief`)

  if (!response.ok) {
    throw new Error('Impossible de charger le bilan de course.')
  }

  return response.json()
}
