/**
 * Notifications non lues et leur compteur, partagés par le badge de
 * l'avatar et la liste du panneau de profil (une notification lue
 * disparaît du panneau ; l'historique reste dans le centre complet).
 */

import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  fetchNotifications,
  markNotificationRead,
  type AppNotification,
} from '../../modules/notifications/notificationsApi'
import { syncAppBadge } from '../../modules/pwa/appBadge'
import { notifyAdminCounts } from '../../core/events/badges'

/** Message du service worker à l'arrivée d'une notification push. */
export const PUSH_MESSAGE = 'opencoach:push'


export interface NotificationFeed {
  items: AppNotification[]
  unreadCount: number
  loaded: boolean
  refresh: () => Promise<void>
  markRead: (notification: AppNotification) => Promise<void>
}


export function useNotificationFeed(): NotificationFeed {
  const [items, setItems] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const data = await fetchNotifications({ unreadOnly: true, limit: 20 })
      setItems(data.items)
      setUnreadCount(data.unread_count)
      void syncAppBadge(data.unread_count)
    } catch {
      // Le centre complet affichera l'erreur si l'API est indisponible.
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    void refresh()

    const interval = window.setInterval(() => void refresh(), 60_000)
    const onChange = () => void refresh()

    // Une notification push vient d'arriver : la bulle suit sans attendre la minute.
    const onWorkerMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type !== PUSH_MESSAGE) return
      void refresh()
      notifyAdminCounts()
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }

    window.addEventListener('focus', onChange)
    window.addEventListener('opencoach:notifications-updated', onChange)
    document.addEventListener('visibilitychange', onVisible)
    navigator.serviceWorker?.addEventListener('message', onWorkerMessage)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onChange)
      window.removeEventListener('opencoach:notifications-updated', onChange)
      document.removeEventListener('visibilitychange', onVisible)
      navigator.serviceWorker?.removeEventListener('message', onWorkerMessage)
    }
  }, [refresh])

  const markRead = useCallback(async (notification: AppNotification) => {
    if (notification.read_at) {
      return
    }

    try {
      await markNotificationRead(notification.id)
      await refresh()
    } catch {
      // La notification reste non lue si la mise à jour échoue.
    }
  }, [refresh])

  return { items, unreadCount, loaded, refresh, markRead }
}
