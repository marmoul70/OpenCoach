/** Rappels datés de l'athlète (`/api/reminders`). */

export interface Reminder {
  id: string
  title: string
  note: string | null
  /** AAAA-MM-JJ */
  remind_on: string
  /** « HH:MM », heure de Paris */
  remind_at: string
  race_id: string | null
  race_name: string | null
  sent: boolean
  /** Parti et pas encore vu sur la page Rappels. */
  unread?: boolean
}

export interface ReminderDraft {
  title: string
  remind_on: string
  remind_at: string
  note: string | null
  race_id: string | null
}

const BASE = '/api/reminders'

/** Émis quand un rappel change ailleurs que sur sa page (carte de CoachIA). */
export const REMINDERS_CHANGED_EVENT = 'opencoach:reminders-changed'

export function notifyRemindersChanged(): void {
  window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT))
}

async function request(url: string, fallback: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (response.ok) return response
  let message = fallback
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') message = body.detail
  } catch {
    // Réponse sans message : on garde le texte par défaut.
  }
  throw new Error(message)
}

const send = (method: 'POST' | 'PUT', draft: ReminderDraft): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(draft),
})

export async function fetchReminders(): Promise<Reminder[]> {
  return (await request(BASE, 'Impossible de charger tes rappels.', { cache: 'no-store' })).json()
}

/** Rappels partis et pas encore vus : pastille de « Rappels » dans le menu. */
export async function fetchUnreadReminders(): Promise<number> {
  const response = await fetch(`${BASE}/unread`, { credentials: 'same-origin', cache: 'no-store' })
  if (!response.ok) throw new Error('Rappels illisibles.')
  return ((await response.json()) as { count: number }).count
}

export async function saveReminder(draft: ReminderDraft, id?: string): Promise<Reminder> {
  const response = id
    ? await request(`${BASE}/${encodeURIComponent(id)}`, 'Rappel non enregistré.', send('PUT', draft))
    : await request(BASE, 'Rappel non enregistré.', send('POST', draft))
  return response.json()
}

export async function deleteReminder(id: string): Promise<void> {
  await request(`${BASE}/${encodeURIComponent(id)}`, 'Rappel non supprimé.', { method: 'DELETE' })
}

/** Ouvre la page des rappels avec le formulaire d'un nouveau rappel déjà rempli (depuis une course, par exemple). */
export function openNewReminder(prefill: { title?: string, raceId?: string } = {}): void {
  const params = new URLSearchParams({ new: '1' })
  if (prefill.title) params.set('title', prefill.title)
  if (prefill.raceId) params.set('race', prefill.raceId)
  window.history.pushState(null, '', `/reminders?${params.toString()}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
