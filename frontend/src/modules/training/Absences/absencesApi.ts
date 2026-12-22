/** Absences prévues (serveur : /api/absences). */

export type AbsenceKind = 'travel' | 'work' | 'family' | 'other'

export interface Absence {
  id: string
  start_date: string
  end_date: string
  kind: AbsenceKind | 'personal'
  limited_minutes: number | null
  note: string | null
  cancelled?: number
  remove_from_watch?: Array<{ date: string, title: string }>
}

export interface AbsenceDraft {
  start_date: string
  end_date: string
  kind: AbsenceKind
  limited_minutes: number | null
  note: string | null
}

async function readError(response: Response, fallback: string): Promise<never> {
  let detail = fallback
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') detail = body.detail
  } catch { /* réponse sans corps */ }
  throw new Error(detail)
}

export async function fetchAbsences(): Promise<Absence[]> {
  const response = await fetch('/api/absences', { headers: { Accept: 'application/json' } })
  if (!response.ok) return readError(response, 'Absences indisponibles.')
  return response.json() as Promise<Absence[]>
}

export async function saveAbsence(draft: AbsenceDraft, id?: string): Promise<Absence> {
  const response = await fetch(id ? `/api/absences/${id}` : '/api/absences', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(draft),
  })
  if (!response.ok) return readError(response, 'Impossible d’enregistrer l’absence.')
  return response.json() as Promise<Absence>
}

export async function deleteAbsence(id: string): Promise<void> {
  const response = await fetch(`/api/absences/${id}`, { method: 'DELETE' })
  if (!response.ok) return readError(response, 'Impossible de supprimer l’absence.')
}
