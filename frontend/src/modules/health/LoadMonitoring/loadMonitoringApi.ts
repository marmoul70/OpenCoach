export interface LoadMonitoring {
  /** Charge aiguë (ATL) / charge chronique (CTL). */
  acwr: number | null
  acwr_level: 'low' | 'ok' | 'high' | 'danger' | 'unknown'
  monotony: number | null
  monotony_high: boolean
  strain: number | null
  message: string
  ctl: number | null
  atl: number | null
}

/** Rapport charge aiguë / chronique et monotonie des 7 derniers jours. */
export async function fetchLoadMonitoring(): Promise<LoadMonitoring> {
  const response = await fetch('/api/training-stats/load-monitoring')
  if (!response.ok) throw new Error('Suivi de la charge indisponible.')
  return response.json() as Promise<LoadMonitoring>
}
