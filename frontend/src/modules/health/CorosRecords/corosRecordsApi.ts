export interface CorosRecord {
  label: string
  value: string
  day: string
  /** Identifiant de la sortie COROS, si elle est dans OpenCoach. */
  activity_id: string | null
}

export interface CorosRecords {
  connected: boolean
  records: CorosRecord[]
}

/** Records de course gardés par la montre COROS. */
export async function fetchCorosRecords(): Promise<CorosRecords> {
  const response = await fetch('/api/training-stats/coros-records')
  if (!response.ok) throw new Error('Records indisponibles.')
  return response.json() as Promise<CorosRecords>
}
