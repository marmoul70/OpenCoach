/** Parcours associé à une séance : il part dans COROS la veille, avec elle. */

import type { TrackPoint } from '../../navigation/routeApi'


export interface SessionRoute {
  route_id: string
  name: string
  distance_km: number
  elevation_gain_m: number | null
  elevation_loss_m: number | null
  track: TrackPoint[]
  /** Déjà rangé dans COROS (même tracé) : il ne sera pas renvoyé. */
  sent_to_coros: boolean
}

/** Émis quand le parcours d'une séance change, pour que sa carte se recharge. */
export const SESSION_ROUTE_CHANGED = 'opencoach:session-route-changed'

async function request(url: string, fallback: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (response.ok) return response
  let message = fallback
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') message = body.detail
  } catch {
    // Réponse sans message : on garde le texte par défaut.
  }
  throw new Error(message)
}

const url = (sessionId: string) => `/api/training-sessions/${encodeURIComponent(sessionId)}/route`

export async function fetchSessionRoute(sessionId: string): Promise<SessionRoute | null> {
  return (await request(url(sessionId), 'Impossible de charger le parcours de la séance.')).json()
}

export async function attachSessionRoute(sessionId: string, routeId: string): Promise<void> {
  await request(url(sessionId), 'Impossible d’associer ce parcours.', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ route_id: routeId }),
  })
  window.dispatchEvent(new CustomEvent(SESSION_ROUTE_CHANGED, { detail: sessionId }))
}

export async function detachSessionRoute(sessionId: string): Promise<void> {
  await request(url(sessionId), 'Impossible de retirer le parcours.', { method: 'DELETE' })
  window.dispatchEvent(new CustomEvent(SESSION_ROUTE_CHANGED, { detail: sessionId }))
}
