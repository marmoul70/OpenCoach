/** Vue d'ensemble de l'Administration : comptes et choses à traiter, sans donnée personnelle. */

export type WatchState = 'linked' | 'stalled' | 'none'

export interface OverviewAccount {
  id: string
  name: string
  active: boolean
  is_admin: boolean
  is_self: boolean
  created_on: string
  last_seen_on: string | null
  watch: WatchState
}

export interface AdminOverview {
  accounts: OverviewAccount[]
  messages_unread: number
  invitation_requests: number
  journal_open: number
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const response = await fetch('/api/admin/overview', { credentials: 'include' })
  if (!response.ok) throw new Error('Vue d’ensemble indisponible.')
  return response.json() as Promise<AdminOverview>
}

/** Ouvre une autre rubrique de l'Administration. */
export function openAdminSection(section: string): void {
  window.history.pushState({ fromHub: true }, '', `/admin?section=${section}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
