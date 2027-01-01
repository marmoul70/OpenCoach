/** Tes autres passages sur les montées, descentes et la boucle d'une sortie. */

import { fromServer, type ApiResponse } from '../api/types'

export interface PassageEffort {
  activity_id: string
  provider: string
  provider_activity_id: string
  name: string
  date: string
  duration_seconds: number
  current: boolean
}

export interface PassageRanking {
  count: number
  rank: number
  efforts: PassageEffort[]
}

export interface SegmentPassages extends PassageRanking {
  kind: 'climb' | 'descent'
  start_distance_m: number
  end_distance_m: number
}

export interface ActivityPassages {
  segments: SegmentPassages[]
  route: PassageRanking | null
}

export async function fetchActivityPassages(activityId: string): Promise<ActivityPassages> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/passages`)
  if (!response.ok) throw new Error('Passages indisponibles.')
  const body: ApiResponse<'/api/activities/{activity_id}/passages'> = await response.json()
  return fromServer<ActivityPassages>(body)
}
