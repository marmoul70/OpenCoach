export interface WatchDetails {
  id: string
  model: string
  brand: string | null
  usage: { activities: number, distance_km: number, hours: number, first_day: string | null, last_day: string | null }
  coros_connected: boolean
  coros: { name: string, model: string | null, serial: string | null, warranty_until: string | null, used_recently: boolean } | null
}

/** Ce que la montre a enregistré, et ce que COROS en dit. */
export async function fetchWatchDetails(id: string): Promise<WatchDetails> {
  const response = await fetch(`/api/equipment/watches/${encodeURIComponent(id)}`)
  if (!response.ok) throw new Error('Fiche de la montre indisponible.')
  return response.json() as Promise<WatchDetails>
}
