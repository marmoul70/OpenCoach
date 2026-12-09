/** Bibliothèque des séances du coach (catalogue construit par le moteur). */

export interface LibraryExercise {
  label: string
  how: string
  avoid: string
}

export interface LibrarySession {
  name: string
  phases: string[]
  example: string
  exercises?: LibraryExercise[]
}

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
