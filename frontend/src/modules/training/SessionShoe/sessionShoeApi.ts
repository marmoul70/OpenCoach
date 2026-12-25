/** Paire d'une séance : proposée par le coach, changée par l'athlète. */

export interface ShoeOption {
  id: string
  label: string
  category: string
  distance_km: number
  worn: boolean
  last_used_on: string | null
}

export interface SessionShoe {
  shoe_id: string | null
  proposed_id: string | null
  chosen: boolean
  reason: string | null
  shoes: ShoeOption[]
}

export async function fetchSessionShoe(sessionId: string): Promise<SessionShoe | null> {
  const response = await fetch(`/api/training-sessions/${sessionId}/shoe`)
  if (!response.ok) throw new Error('Paire indisponible.')
  return response.json() as Promise<SessionShoe | null>
}

/** shoeId null : revenir à la paire proposée par le coach. */
export async function saveSessionShoe(sessionId: string, shoeId: string | null): Promise<SessionShoe | null> {
  const response = await fetch(`/api/training-sessions/${sessionId}/shoe`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shoe_id: shoeId }),
  })
  if (!response.ok) throw new Error('Impossible de changer la paire.')
  return response.json() as Promise<SessionShoe | null>
}

/** « Route · 512 km », « Trail · 80 km · usée ». */
export function shoeLine(shoe: ShoeOption): string {
  const kind = shoe.category === 'trail' ? 'Trail' : shoe.category === 'road' ? 'Route' : 'Autre'
  return `${kind} · ${Math.round(shoe.distance_km)} km${shoe.worn ? ' · usée' : ''}`
}
