export interface RecoveryHeartRateReading {
  day: string
  start_bpm: number
  two_min_bpm: number
  /** Battements perdus dans les deux minutes après l'arrêt. */
  drop_bpm: number
}

export interface RecoveryHeartRate {
  readings: RecoveryHeartRateReading[]
  recent_drop: number | null
  usual_drop: number | null
  trend: 'slower' | 'faster' | 'usual' | null
  message: string | null
}

/** FC de récupération relevée par la montre après chaque sortie. */
export async function fetchRecoveryHeartRate(): Promise<RecoveryHeartRate> {
  const response = await fetch('/api/training-stats/recovery-heart-rate')
  if (!response.ok) throw new Error('FC de récupération indisponible.')
  return response.json() as Promise<RecoveryHeartRate>
}
