/**
 * Compteurs de l'Administration (messages à lire, demandes d'invitation,
 * problèmes du journal), partagés par la page Administration, le lien
 * « Administration » du panneau du profil et la bulle de l'avatar : une
 * pastille rangée dans un sous-menu se voit aussi sur l'avatar.
 */

import { useEffect, useState } from 'react'

import { fetchAdminOverview } from '../../modules/admin/overviewApi'
import { ADMIN_COUNTS_EVENT } from '../events/badges'


export interface AdminCounts {
  messages: number
  invitations: number
  journal: number
}

const REFRESH_MS = 10 * 60 * 1000

export function adminTotal(counts: AdminCounts | null): number {
  if (!counts) return 0
  return counts.messages + counts.invitations + counts.journal
}

/** Bulle de l'avatar : jamais moins que les notifications non lues, ni que ce qui attend l'admin. */
export function avatarCount(unread: number, counts: AdminCounts | null): number {
  return Math.max(unread, adminTotal(counts))
}

export function useAdminCounts(enabled: boolean): AdminCounts | null {
  const [counts, setCounts] = useState<AdminCounts | null>(null)

  useEffect(() => {
    if (!enabled) {
      setCounts(null)
      return
    }
    let active = true
    const load = () => {
      fetchAdminOverview()
        .then(overview => {
          if (active) {
            setCounts({
              messages: overview.messages_unread,
              invitations: overview.invitation_requests,
              journal: overview.journal_open,
            })
          }
        })
        .catch(() => {})
    }
    const onVisible = () => { if (document.visibilityState === 'visible') load() }
    load()
    const timer = window.setInterval(load, REFRESH_MS)
    window.addEventListener('popstate', load)
    window.addEventListener(ADMIN_COUNTS_EVENT, load)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('popstate', load)
      window.removeEventListener(ADMIN_COUNTS_EVENT, load)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled])

  return counts
}
