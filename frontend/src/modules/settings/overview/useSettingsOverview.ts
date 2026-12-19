/** Charge l'état de chaque rubrique des Réglages ; `reload` après la fermeture d'un panneau. */

import { useCallback, useEffect, useState } from 'react'

import { fetchCorosConnection, fetchIntervalsConnection, type CorosConnection, type IntervalsConnection } from '../../../core/integrations'
import { fetchNotificationKinds, type NotificationKindPreference } from '../../notifications/notificationPreferencesApi'
import { fetchFeedPath } from '../CalendarSection/calendarApi'

import type { DevicePermission } from './summaries'

function devicePermission(): DevicePermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export interface OverviewData {
  coros: CorosConnection | null | undefined
  intervals: IntervalsConnection | null | undefined
  kinds: NotificationKindPreference[] | null | undefined
  feed: string | null | undefined
  device: DevicePermission
}

export function useSettingsOverview() {
  const [data, setData] = useState<OverviewData>({ coros: undefined, intervals: undefined, kinds: undefined, feed: undefined, device: devicePermission() })

  const reload = useCallback(() => {
    // Chaque source arrive seule : une rubrique indisponible n'empêche pas les autres.
    const set = (patch: Partial<OverviewData>) => setData(current => ({ ...current, ...patch }))
    set({ device: devicePermission() })
    fetchCorosConnection().then(coros => set({ coros }), () => set({ coros: null }))
    fetchIntervalsConnection().then(intervals => set({ intervals }), () => set({ intervals: null }))
    fetchNotificationKinds().then(kinds => set({ kinds }), () => set({ kinds: null }))
    fetchFeedPath().then(feed => set({ feed }), () => set({ feed: null }))
  }, [])

  useEffect(() => { reload() }, [reload])
  return { data, reload }
}
