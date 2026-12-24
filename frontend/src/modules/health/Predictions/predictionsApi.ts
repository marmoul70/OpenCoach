export type PredictionKey = '5k' | '10k' | 'half_marathon' | 'marathon'

export type PredictionPoint = { day: string } & Partial<Record<PredictionKey, number>>

export interface RacePredictions {
  points: PredictionPoint[]
  message: string | null
}

/** Temps prédits par la montre, jour par jour. */
export async function fetchRacePredictions(): Promise<RacePredictions> {
  const response = await fetch('/api/training-stats/predictions')
  if (!response.ok) throw new Error('Prédictions indisponibles.')
  return response.json() as Promise<RacePredictions>
}
