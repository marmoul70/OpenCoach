/** Matériel d'une séance sans course : plusieurs objets du Matériel, choisis par l'athlète. */

import type { ApiBody, ApiResponse } from '../../../core/api/types'

import type { GearItem } from '../../../core/equipment/gearApi'

export async function fetchSessionGear(sessionId: string): Promise<string[]> {
  const response = await fetch(`/api/training-sessions/${sessionId}/gear`)
  if (!response.ok) throw new Error('Matériel indisponible.')
  const body: ApiResponse<'/api/training-sessions/{session_id}/gear'> = await response.json()
  return body.gear_ids
}

export async function saveSessionGear(sessionId: string, gearIds: string[]): Promise<string[]> {
  const response = await fetch(`/api/training-sessions/${sessionId}/gear`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gear_ids: gearIds } satisfies ApiBody<'/api/training-sessions/{session_id}/gear', 'put'>),
  })
  if (!response.ok) throw new Error('Impossible d’enregistrer le matériel.')
  const body: ApiResponse<'/api/training-sessions/{session_id}/gear', 'put'> = await response.json()
  return body.gear_ids
}

/** Par nom. */
export function orderGear(items: GearItem[]): GearItem[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}
