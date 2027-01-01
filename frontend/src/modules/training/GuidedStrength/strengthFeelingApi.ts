/** Ressenti de fin de séance de renfo, envoyé au serveur. */

import type { ApiResponse } from '../../../core/api/types'

export type Feeling = 'easy' | 'good' | 'hard'

export const CHOICES: { value: Feeling; label: string }[] = [
  { value: 'easy', label: 'Trop facile' },
  { value: 'good', label: 'Juste bien' },
  { value: 'hard', label: 'Trop dur' },
]

export async function sendStrengthFeeling(title: string, feeling: Feeling, exercises: string[]): Promise<string> {
  const response = await fetch('/api/coach/strength/feeling', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, feeling, exercises }),
  })
  if (!response.ok) throw new Error('Ressenti non enregistré.')
  const body: ApiResponse<'/api/coach/strength/feeling', 'post'> = await response.json()
  return body.note
}
