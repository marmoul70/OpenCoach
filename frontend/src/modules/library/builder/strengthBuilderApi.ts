/** Séances de renforcement créées à la demande (générateur du coach). */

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
