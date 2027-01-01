/** Échanger une séance planifiée contre une autre de la bibliothèque. */

import { fromServer, type ApiResponse } from '../api/types'

export interface SessionSwapOption {
  key: string
  kind: 'variant' | 'neighbour'
  type: string
  title: string
  summary: string
  durationMinutes: number
  distanceKm: number | null
}

interface SwapOptionApi {
  key: string
  kind: 'variant' | 'neighbour'
  type: string
  title: string
  summary: string
  duration_minutes: number
  distance_km: number | null
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json() as { detail?: unknown }
    if (typeof data.detail === 'string') return data.detail
  } catch {
    // corps illisible : message par défaut
  }
  return fallback
}

export async function fetchSessionSwapOptions(sessionId: string): Promise<SessionSwapOption[]> {
  const response = await fetch(`/api/training-sessions/${sessionId}/swap-options`, { credentials: 'include' })
  if (!response.ok) throw new Error(await errorMessage(response, 'Impossible de proposer d’autres séances.'))
  const data: ApiResponse<'/api/training-sessions/{session_id}/swap-options'> = await response.json()
  return data.options.map(item => fromServer<SwapOptionApi>(item)).map(option => ({
    key: option.key,
    kind: option.kind,
    type: option.type,
    title: option.title,
    summary: option.summary,
    durationMinutes: option.duration_minutes,
    distanceKm: option.distance_km,
  }))
}

export async function swapTrainingSession(sessionId: string, key: string): Promise<void> {
  const response = await fetch(`/api/training-sessions/${sessionId}/swap`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key }),
  })
  if (!response.ok) throw new Error(await errorMessage(response, 'Impossible de changer la séance.'))
}
