import { fromServer, type ApiResponse } from '../../core/api/types'

export interface PreviousEdition {
  id: string
  name: string
  date: string
  status: 'completed' | 'abandoned'
  time_minutes: number | null
  ranking: number | null
  distance_km: number
  elevation_gain_m: number | null
}

export interface PreviousEditionResponse {
  previous: PreviousEdition | null
  lines: string[]
}

/** Édition précédente de la course et comparaison (temps, objectif). */
export async function fetchPreviousEdition(raceId: string): Promise<PreviousEditionResponse> {
  const response = await fetch(`/api/races/${raceId}/previous-edition`)
  if (!response.ok) throw new Error('Édition précédente indisponible.')
  const body: ApiResponse<'/api/races/{race_id}/previous-edition'> = await response.json()
  return fromServer<PreviousEditionResponse>(body)
}
