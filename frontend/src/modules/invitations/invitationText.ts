/** Textes purs de la rubrique Invitations (dates à l'heure de Paris). */

import type { InvitationRequestRow, InvitationRow, InvitationState } from './invitationApi'


/** Le serveur rend des heures UTC sans fuseau. */
function asDate(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`)
}

export function readableDay(value: string): string {
  return asDate(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
}

export function readableMoment(value: string): string {
  const date = asDate(value)
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', ' h ')
  return `${day} à ${time}`
}

export const STATE_LABELS: Record<InvitationState, string> = {
  pending: 'En attente',
  used: 'Compte créé',
  expired: 'Expirée',
  revoked: 'Retirée',
}

export function fullName(row: { first_name: string, last_name: string, email: string }): string {
  const name = `${row.first_name} ${row.last_name}`.trim()
  return name || row.email
}

export function invitationNote(row: InvitationRow): string {
  if (row.state === 'used' && row.used_at) return `Compte créé le ${readableDay(row.used_at)}`
  if (row.state === 'pending') return `Valable jusqu’au ${readableDay(row.expires_at)}`
  if (row.state === 'expired') return `Expirée le ${readableDay(row.expires_at)}`
  return `Envoyée le ${readableDay(row.created_at)}`
}

export function pendingRequests(rows: InvitationRequestRow[]): InvitationRequestRow[] {
  return rows.filter(row => row.status === 'pending')
}

export function requestsSummary(pending: number): string {
  if (pending === 0) return 'Aucune demande en attente.'
  return pending === 1 ? '1 demande attend ta réponse.' : `${pending} demandes attendent ta réponse.`
}
