/** Bibliothèque des séances du coach (catalogue construit par le moteur). */

export interface LibraryExercise {
  name: string
  label: string
  how: string
  avoid: string
}

export interface LibrarySession {
  name: string
  phases: string[]
  example: string
  exercises?: LibraryExercise[]
  preferable?: boolean
  /** Échauffement et retour au calme, une ligne par étape. */
  warmup?: string[]
  cooldown?: string[]
  /** Séance d'une traite : conseil de départ au lieu d'un échauffement. */
  start_note?: string | null
  /** Comment courir le travail. */
  effort?: string | null
  /** Test de terrain : programmable depuis la bibliothèque. */
  field_test?: string | null
}

export type SessionPreference = 'favorite' | 'avoid'
export type SessionPreferences = Record<string, SessionPreference>

export interface LibraryFamily {
  key: string
  title: string
  description: string
  sessions: LibrarySession[]
}

export async function fetchSessionLibrary(): Promise<LibraryFamily[]> {
  const response = await fetch('/api/coach/library', { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de charger la bibliothèque de séances.')
  const data = await response.json() as { families: LibraryFamily[] }
  return data.families
}

export async function fetchSessionPreferences(): Promise<SessionPreferences> {
  const response = await fetch('/api/coach/library/preferences', { credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de charger tes préférences.')
  const data = await response.json() as { preferences: SessionPreferences }
  return data.preferences
}

export async function saveSessionPreference(
  name: string,
  preference: SessionPreference | null,
): Promise<SessionPreferences> {
  const response = await fetch('/api/coach/library/preferences', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, preference }),
  })
  if (!response.ok) throw new Error('Impossible d’enregistrer la préférence.')
  const data = await response.json() as { preferences: SessionPreferences }
  return data.preferences
}
