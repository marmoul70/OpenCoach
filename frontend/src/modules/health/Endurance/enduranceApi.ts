export interface EnduranceOuting {
  day: string
  minutes: number
  /** Battements en plus, à effort égal, en deuxième moitié (%). */
  drift_percent: number
  temperature_c: number | null
  hot: boolean
}

export interface Endurance {
  outings: EnduranceOuting[]
  recent_percent: number | null
  previous_percent: number | null
  message: string | null
}

/** Tenue sur la durée, sortie longue après sortie longue (2 ans). */
export async function fetchEndurance(): Promise<Endurance> {
  const response = await fetch('/api/training-stats/endurance')
  if (!response.ok) throw new Error('Endurance indisponible.')
  return response.json() as Promise<Endurance>
}
