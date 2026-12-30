/** Séances de renforcement créées à la demande (générateur du coach). */

import { notifyTrainingSessionUpdated } from '../../../core/events/training'
import type { StrengthExercise } from '../../training/sessionGuidanceApi'

export interface BuilderRequest {
  minutes: number
  zones: string[]
  goal: string
  level: number
  seed?: number
  previous?: string[]
}

export interface GeneratedStrength {
  title: string
  minutes: number
  zones: string[]
  goal: string
  level: number
  spared_joints: string[]
  equipment: string[]
  warmup: StrengthExercise[]
  exercises: StrengthExercise[]
}

async function post<T>(path: string, body: unknown, failure: string): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof detail?.detail === 'string' ? detail.detail : failure)
  }
  return await response.json() as T
}

export function generateStrength(request: BuilderRequest): Promise<GeneratedStrength> {
  return post('/api/coach/strength/generate', request, 'Impossible de créer la séance.')
}

export async function fetchAlternatives(request: BuilderRequest, name: string, session: string[]): Promise<StrengthExercise[]> {
  const data = await post<{ alternatives: StrengthExercise[] }>(
    '/api/coach/strength/alternatives',
    { ...request, name, session },
    'Impossible de trouver un autre exercice.',
  )
  return data.alternatives
}

export function scheduleStrength(date: string, title: string, exercises: StrengthExercise[]): Promise<{ id: string, date: string, minutes: number }> {
  return post(
    '/api/coach/strength/schedule',
    { date, title, exercises: exercises.map(({ name, sets, reps }) => ({ name, sets, reps })) },
    'Séance non ajoutée.',
  )
}

export interface SavedStrength {
  id: string
  name: string
  minutes: number
  last_done_on: string | null
  warmup: StrengthExercise[]
  exercises: StrengthExercise[]
}

export interface StrengthHistoryItem {
  done_on: string
  title: string
  count: number
}

const dose = (exercises: StrengthExercise[]) => exercises.map(({ name, sets, reps }) => ({ name, sets, reps }))

export async function fetchMine(): Promise<{ sessions: SavedStrength[], history: StrengthHistoryItem[] }> {
  const response = await fetch('/api/coach/strength/mine', { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de lire tes séances.')
  return await response.json() as { sessions: SavedStrength[], history: StrengthHistoryItem[] }
}

export async function saveMine(name: string, exercises: StrengthExercise[], id?: string): Promise<SavedStrength> {
  const response = await fetch(id ? `/api/coach/strength/mine/${id}` : '/api/coach/strength/mine', {
    method: id ? 'PUT' : 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, exercises: dose(exercises) }),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof detail?.detail === 'string' ? detail.detail : 'Séance non enregistrée.')
  }
  return await response.json() as SavedStrength
}

export async function deleteMine(id: string): Promise<void> {
  const response = await fetch(`/api/coach/strength/mine/${id}`, { method: 'DELETE', credentials: 'include' })
  if (!response.ok) throw new Error('Séance non supprimée.')
}

/**
 * Séance guidée terminée : gardée pour varier les prochaines et ajoutée au Plan du jour, faite (jamais bloquant).
 * Rend l'identifiant de la séance du Plan, pour y associer ensuite la sortie de la montre.
 */
export async function logDone(title: string, exercises: StrengthExercise[], savedId?: string): Promise<string | null> {
  try {
    const response = await fetch('/api/coach/strength/done', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, exercises: dose(exercises), saved_id: savedId ?? null }),
    })
    if (!response.ok) return null
    const data = await response.json() as { session_id?: string | null }
    window.dispatchEvent(new Event(MINE_CHANGED_EVENT))
    notifyTrainingSessionUpdated()
    return data.session_id ?? null
  } catch {
    return null
  }
}

export const MINE_CHANGED_EVENT = 'opencoach:strength-mine-changed'
