/** Records battus par une sortie (de toujours ou de l'année). */

export interface ActivityRecord {
  kind: 'all_time' | 'year' | 'longest_year'
  label: string
  title: string
  text: string
}

export async function fetchActivityRecords(activityId: string): Promise<ActivityRecord[]> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/records`)
  if (!response.ok) throw new Error('Records indisponibles.')
  const data = await response.json() as { records: ActivityRecord[] }
  return data.records
}
