export interface FeelingLoadDay {
  day: string
  load: number
  energy: number | null
  wellness: number | null
}

export interface FeelingLoad {
  days: FeelingLoadDay[]
  insight: string | null
  /** Énergie ou bien-être en baisse : remarque en orange. */
  attention?: boolean
}

/** Charge et notes du check-in jour par jour (8 semaines par défaut). */
export async function fetchFeelingLoad(days = 56): Promise<FeelingLoad> {
  const response = await fetch(`/api/training-stats/feeling-load?days=${days}`)
  if (!response.ok) throw new Error('Ressenti et charge indisponibles.')
  return response.json() as Promise<FeelingLoad>
}
