/** Changer une séance prévue : l'inverser, l'annuler ou la déplacer. */

import { fromServer, type ApiResponse } from '../api/types'

/** « day » : ça ne va pas aujourd'hui. « plan » : l'athlète organise sa semaine. */
export type ChangeMode = 'day' | 'plan'


export interface ChangeSession {
  id: string
  title: string
  date: string
  duration_minutes: number
  major: boolean
  on_watch: boolean
}

export interface ChangeOption {
  kind: 'move' | 'exchange'
  date: string
  other: ChangeSession | null
  warnings: string[]
  recommended: boolean
  /** Mode « plan » : qualité du placement, de 0 à 100. */
  score: number | null
  /** Types des séances déjà prévues ce jour-là. */
  planned_types: string[]
}

export interface ChangeOptions {
  session: ChangeSession
  unavailable: boolean
  /** Malade ou douleur forte : mieux vaut annuler. */
  cancel_recommended: boolean
  options: ChangeOption[]
}

export interface ChangeResult {
  session: ChangeSession
  other: ChangeSession | null
  watch_updated: string[]
  watch_manual: string[]
  /** Anciennes copies à supprimer dans l’application COROS (elle ne sait pas déplacer). */
  watch_remove: { title: string, date: string }[]
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Action impossible pour le moment.')
  }
  return response.json() as Promise<T>
}

export async function fetchChangeOptions(sessionId: string, mode: ChangeMode = 'day'): Promise<ChangeOptions> {
  return fromServer<ChangeOptions>(await read<ApiResponse<'/api/training-sessions/{session_id}/change-options'>>(
    await fetch(`/api/training-sessions/${sessionId}/change-options?mode=${mode}`),
  ))
}

export async function changeSession(
  sessionId: string,
  change: { action: 'cancel' } | { action: 'move', target_date: string, kind: ChangeOption['kind'] },
  mode: ChangeMode = 'day',
): Promise<ChangeResult> {
  return fromServer<ChangeResult>(await read<ApiResponse<'/api/training-sessions/{session_id}/change', 'post'>>(await fetch(`/api/training-sessions/${sessionId}/change`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...change, mode }),
  })))
}
