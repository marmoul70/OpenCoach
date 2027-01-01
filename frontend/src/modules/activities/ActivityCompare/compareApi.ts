/** Comparer deux sorties : données du serveur. A = la sortie ouverte, B = celle choisie. */

import { fromServer, type ApiResponse } from '../../../core/api/types'

export interface CompareCard {
  id: string
  provider: string
  provider_activity_id: string
  name: string
  date: string
  sport_type: string
  distance_km: number | null
  moving_seconds: number | null
  pace_s_per_km: number | null
  elevation_gain_m: number | null
  average_heart_rate: number | null
  average_cadence: number | null
}

export interface ComparePoint {
  km: number
  pace_a: number | null
  pace_b: number | null
  hr_a: number | null
  hr_b: number | null
  gap_s: number | null
}

export interface CompareSegment {
  kind: 'climb' | 'descent'
  start_km: number
  end_km: number
  elevation_m: number | null
  seconds_a: number
  seconds_b: number
}

export interface Comparison {
  a: CompareCard
  b: CompareCard
  same_route: boolean
  summary: string
  points: ComparePoint[]
  segments: CompareSegment[]
}

export interface CompareCandidates {
  same_place: CompareCard[]
  recent: CompareCard[]
}

export async function fetchCompareCandidates(activityId: string): Promise<CompareCandidates> {
  const response = await fetch(`/api/activities/${activityId}/compare-candidates`)
  if (!response.ok) throw new Error('Sorties indisponibles.')
  const body: ApiResponse<'/api/activities/{activity_id}/compare-candidates'> = await response.json()
  return fromServer<CompareCandidates>(body)
}

export async function fetchComparison(activityId: string, otherId: string): Promise<Comparison> {
  const response = await fetch(`/api/activities/${activityId}/compare/${otherId}`)
  if (!response.ok) throw new Error('Comparaison indisponible.')
  const body: ApiResponse<'/api/activities/{activity_id}/compare/{other_id}'> = await response.json()
  return fromServer<Comparison>(body)
}
