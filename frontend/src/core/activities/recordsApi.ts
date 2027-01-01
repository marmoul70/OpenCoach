/** Records battus par une sortie (de toujours ou de l'année). */

import { fromServer, type ApiResponse } from '../api/types'

export interface ActivityRecord {
  kind: 'all_time' | 'year' | 'longest_year'
  label: string
  title: string
  text: string
}

export async function fetchActivityRecords(activityId: string): Promise<ActivityRecord[]> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/records`)
  if (!response.ok) throw new Error('Records indisponibles.')
  const body: ApiResponse<'/api/activities/{activity_id}/records'> = await response.json()
  return fromServer<ActivityRecord[]>(body.records)
}
