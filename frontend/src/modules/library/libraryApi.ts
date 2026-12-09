/** Bibliothèque des séances du coach (catalogue construit par le moteur). */

export interface LibrarySession {
  name: string
  phases: string[]
  example: string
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
