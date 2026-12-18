export interface RacePlanSection {
  title: string
  items: string[]
}

export interface RacePlan {
  race_id: string
  km_effort: number | null
  days_until: number
  estimated_time_min_minutes: number | null
  estimated_time_max_minutes: number | null
  recommended_time_minutes: number | null
  required_vma_percent: number | null
  verdict: 'realistic' | 'ambitious' | 'comfortable' | null
  summary: string
  sections: RacePlanSection[]
  /** Fréquence cardiaque à ne pas dépasser la première heure (haut de la zone 2). */
  first_hour_max_bpm?: number | null
  /** Ravitaillement en bref ; null : course courte (moins de 1 h 15) ou durée inconnue. */
  fuel?: RaceFuel | null
  /** Sorties sur lesquelles repose le temps estimé ; vide : calcul d'après la VMA. */
  reference_efforts?: RacePlanEffort[]
}

export interface RacePlanEffort {
  name: string
  day: string
  distance_km: number
  elevation_gain_m: number
  moving_minutes: number
  provider: string
  provider_activity_id: string
}

export interface RaceIntake {
  /** Minutes depuis le départ. */
  minute: number
  kind: string
  name: string
  caffeine: boolean
}

export interface RaceFuel {
  carbs_min_per_hour: number
  carbs_max_per_hour: number
  quantities: { name: string, kind: string, count: number, product_id?: string | null }[]
  /** Plan détaillé, seulement avec les produits de l'athlète. */
  minutes?: number | null
  carbs_target?: number | null
  sodium_per_hour?: number | null
  sodium_target?: number | null
  fluids_per_hour_ml?: number | null
  schedule?: RaceIntake[]
  drink_minutes?: number[]
  spare_kind?: string | null
}


export async function fetchRacePlan(
  raceId: string,
): Promise<RacePlan> {
  const response = await fetch(
    `/api/races/${raceId}/plan`,
  )

  if (!response.ok) {
    throw new Error(
      'Impossible de charger le plan de course.',
    )
  }

  return response.json()
}


export function formatPlanDuration(
  minutes: number,
): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)

  if (hours === 0) {
    return `${rest} min`
  }

  return rest === 0
    ? `${hours} h`
    : `${hours} h ${String(rest).padStart(2, '0')}`
}
