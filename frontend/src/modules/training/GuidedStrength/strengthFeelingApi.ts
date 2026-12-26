/** Ressenti de fin de séance de renfo, envoyé au serveur. */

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
  return ((await response.json()) as { note: string }).note
}
