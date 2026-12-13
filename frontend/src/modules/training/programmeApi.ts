/** Programme absent : savoir pourquoi, et le créer sans attendre dimanche. */

export interface Programme {
  status: 'ready' | 'missing' | 'incomplete_profile' | 'paused'
  week_start: string | null
  missing_settings: string[]
}


async function read(response: Response, fallback: string): Promise<Programme> {
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof data?.detail === 'string' ? data.detail : fallback)
  }
  return await response.json() as Programme
}


export async function fetchProgramme(): Promise<Programme> {
  return read(await fetch('/api/coach/programme'), 'Impossible de lire ton programme.')
}


export async function createProgramme(): Promise<Programme> {
  return read(
    await fetch('/api/coach/programme', { method: 'POST' }),
    'Impossible de créer ton programme.',
  )
}
