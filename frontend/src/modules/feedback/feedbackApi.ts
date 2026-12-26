/** Messages à l'administrateur : un problème ou une idée, et sa réponse. */

export type FeedbackKind = 'problem' | 'idea'

export interface FeedbackMessage {
  id: string
  kind: FeedbackKind
  message: string
  page: string | null
  created_at: string
  reply: string | null
  replied_at: string | null
}

export interface AdminFeedbackMessage extends FeedbackMessage {
  author: string
  app_version: string | null
  read: boolean
}

export const OPEN_FEEDBACK_EVENT = 'opencoach:open-feedback'

export function openFeedback(): void {
  window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT))
}

async function json<T>(response: Response, fallback: string): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null
    throw new Error(typeof body?.detail === 'string' ? body.detail : fallback)
  }
  return response.json() as Promise<T>
}

export async function fetchMyFeedback(): Promise<FeedbackMessage[]> {
  return json(await fetch('/api/feedback', { credentials: 'include' }), 'Tes messages sont indisponibles.')
}

export async function sendFeedback(kind: FeedbackKind, message: string, page: string): Promise<FeedbackMessage> {
  const response = await fetch('/api/feedback', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, message, page }),
  })
  return json(response, 'Le message n’est pas parti. Réessaie.')
}

export async function fetchAdminFeedback(): Promise<{ unread: number, messages: AdminFeedbackMessage[] }> {
  return json(await fetch('/api/admin/feedback', { credentials: 'include' }), 'Messages indisponibles.')
}

export async function replyFeedback(id: string, reply: string): Promise<AdminFeedbackMessage> {
  const response = await fetch(`/api/admin/feedback/${id}/reply`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reply }),
  })
  return json(response, 'La réponse n’est pas partie. Réessaie.')
}

export async function markFeedbackRead(id: string, read: boolean): Promise<AdminFeedbackMessage> {
  const response = await fetch(`/api/admin/feedback/${id}/read`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ read }),
  })
  return json(response, 'Impossible de changer l’état du message.')
}

export async function deleteFeedback(id: string): Promise<void> {
  const response = await fetch(`/api/admin/feedback/${id}`, { method: 'DELETE', credentials: 'include' })
  if (!response.ok) throw new Error('Impossible de supprimer le message.')
}

/** « 26 déc. à 16 h 05 », à l'heure de Paris. */
export function formatMessageDate(value: string): string {
  const date = new Date(value.endsWith('Z') || value.includes('+') ? value : `${value}Z`)
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', ' h ')
  return `${day} à ${time}`
}
