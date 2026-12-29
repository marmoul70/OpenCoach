export interface ClimbForecast {
  grade_percent: number
  zone: 'z2' | 'z3' | 'z4'
  heart_rate: number
  vertical_m_per_hour: number
}

export interface ClimbEfficiency {
  available: boolean
  outings?: number
  segments?: number
  forecasts?: ClimbForecast[]
  /** Évolution à pente et cœur égaux ; null sans assez de sorties récentes. */
  trend?: 'better' | 'stable' | 'worse' | null
  change_percent?: number | null
  recent_outings?: number
  message?: string
}

/** Ta montée : vitesse de montée prévue selon la pente et le cœur (12 derniers mois). */
export async function fetchClimbEfficiency(): Promise<ClimbEfficiency> {
  const response = await fetch('/api/training-stats/climb-efficiency')
  if (!response.ok) throw new Error('Montée indisponible.')
  return response.json() as Promise<ClimbEfficiency>
}
