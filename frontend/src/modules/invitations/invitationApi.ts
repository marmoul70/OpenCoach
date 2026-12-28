/** Invitations : demande publique, lien d'invitation, gestion par les administrateurs. */

import { thenRefreshBadges } from '../../core/events/badges'
export interface InvitationAsk {
  first_name: string
  last_name: string
  email: string
  message: string
  /** Champ caché, rempli seulement par les robots. */
  website?: string
}

export interface InvitationPreview {
  email: string
  first_name: string
  last_name: string
  expires_at: string
}

export interface InvitationRequestRow {
  id: string
  first_name: string
  last_name: string
  email: string
  message: string | null
  status: 'pending' | 'invited' | 'declined'
  created_at: string
}

export type InvitationState = 'pending' | 'used' | 'expired' | 'revoked'

export interface InvitationRow {
  id: string
  email: string
  first_name: string
  last_name: string
  state: InvitationState
  created_at: string
  expires_at: string
  used_at: string | null
}

export interface AdminInvitations {
  requests: InvitationRequestRow[]
  invitations: InvitationRow[]
}

export interface InvitationCreated {
  invitation: InvitationRow
  link: string
  mail_sent: boolean
  mail_error: string | null
}

export interface InvitationInput {
  request_id?: string
  email?: string
  first_name?: string
  last_name?: string
}


async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    let detail = 'Action impossible pour le moment : réessaie plus tard.'
    try {
      const data = await response.json()
      if (typeof data?.detail === 'string') detail = data.detail
      else if (Array.isArray(data?.detail)) detail = 'Vérifie les champs : un nom ou une adresse est trop long.'
    } catch {
      // Réponse sans JSON : message générique.
    }
    throw new Error(detail)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}


export function requestInvitation(input: InvitationAsk): Promise<{ ok: boolean }> {
  return send('/api/invitations/request', 'POST', input)
}

/** null : lien inconnu, déjà utilisé, retiré ou expiré. */
export async function fetchInvitation(token: string): Promise<InvitationPreview | null> {
  const response = await fetch(`/api/invitations/${encodeURIComponent(token)}`, { credentials: 'same-origin' })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Invitation illisible pour le moment.')
  return response.json() as Promise<InvitationPreview>
}

export function fetchAdminInvitations(): Promise<AdminInvitations> {
  return thenRefreshBadges(send<AdminInvitations>('/api/admin/invitations', 'GET'), { notifications: true })
}

export function sendInvitation(input: InvitationInput): Promise<InvitationCreated> {
  return thenRefreshBadges(send<InvitationCreated>('/api/admin/invitations', 'POST', input))
}

export function declineRequest(id: string): Promise<void> {
  return thenRefreshBadges(send<void>(`/api/admin/invitations/requests/${id}/decline`, 'POST'))
}

export function revokeInvitation(id: string): Promise<void> {
  return thenRefreshBadges(send<void>(`/api/admin/invitations/${id}`, 'DELETE'))
}

/** Jeton du lien `/invitation/<jeton>`, ou null. */
export function invitationTokenFromPath(path: string): string | null {
  const match = /^\/invitation\/([A-Za-z0-9_-]{20,200})\/?$/.exec(path)
  return match ? match[1] : null
}

/** Adresse `/invitation` sans jeton : ouvre la demande d’invitation (lien du site vitrine). */
export function isInvitationRequestPath(path: string): boolean {
  return /^\/invitation\/?$/.test(path)
}
