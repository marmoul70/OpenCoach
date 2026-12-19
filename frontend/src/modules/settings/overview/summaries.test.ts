import { afterEach, describe, expect, it, vi } from 'vitest'

import { alerts, corosTile, intervalsTile, locationTile, notificationsTile } from './summaries'

const coros = {
  provider: 'coros' as const, configured: true, connected: true, enabled: true, last_synced_at: null, sync_interval_hours: 12,
  categories: {}, initial_import_months: 6 as const, sync_job: null, sync_overdue_hours: null, activities_synced_at: '2026-12-19T09:48:00Z',
}

afterEach(() => vi.useRealTimers())

describe('réglages d’un coup d’œil', () => {
  it('résume COROS et Intervals', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-19T10:00:00Z'))
    expect(corosTile(coros)).toEqual({ value: 'Synchronisé il y a 12 min', sub: 'Sorties toutes les 15 min · santé toutes les 12 h', badge: { label: 'Connecté', tone: 'ok' } })
    expect(corosTile({ ...coros, sync_overdue_hours: 30 }).badge?.label).toBe('En retard')
    expect(corosTile(null).value).toBe('Non connecté')
    expect(intervalsTile(null).badge?.label).toBe('Facultatif')
  })

  it('compte les notifications et signale ce téléphone', () => {
    const kinds = [{ key: 'a', label: 'A', description: '', enabled: true }, { key: 'b', label: 'B', description: '', enabled: false }]
    expect(notificationsTile(kinds, 'granted')).toEqual({ value: '1 sur 2 activée', sub: 'Ce téléphone les reçoit' })
    expect(notificationsTile(kinds, 'denied').badge?.tone).toBe('warn')
  })

  it('met en tête ce qui demande une action', () => {
    const list = alerts({ notifications: notificationsTile([], 'denied'), location: locationTile(undefined), coros: corosTile({ ...coros, sync_overdue_hours: 30 }) })
    expect(list.map(item => item.page)).toEqual(['coros', 'notifications', 'location'])
    expect(alerts({ location: locationTile('Lyon') })).toEqual([])
  })
})
