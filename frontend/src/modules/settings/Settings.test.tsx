import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../core/profile', () => ({ useAthleteProfile: () => ({ location: { name: 'Lyon' } }) }))
vi.mock('../../core/map/mapPreferences', () => ({ useMapPreferences: () => ({ saved: { layer: 'osm', marked_trails: true }, shown: { layer: 'osm', marked_trails: true } }) }))
vi.mock('../../core/integrations', () => ({
  fetchCorosConnection: async () => ({ connected: true, enabled: true, sync_interval_hours: 12, last_synced_at: null, activities_synced_at: null, sync_overdue_hours: null }),
  fetchIntervalsConnection: async () => ({ configured: false, enabled: false, last_synced_at: null }),
}))
vi.mock('../notifications/notificationPreferencesApi', () => ({
  fetchNotificationKinds: async () => [{ key: 'a', label: 'A', description: '', enabled: true }, { key: 'b', label: 'B', description: '', enabled: true }],
}))
vi.mock('./CalendarSection/calendarApi', () => ({ fetchFeedPath: async () => null }))
vi.mock('./CorosSection', () => ({ CorosSection: () => <p>Réglages COROS</p> }))
vi.mock('./NotificationsSection', () => ({ NotificationsSection: () => <p>Réglages des notifications</p> }))

import { Settings } from './Settings'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
})

describe('Réglages d’un coup d’œil', () => {
  it('donne l’état de chaque rubrique et ouvre ses réglages dans un panneau', async () => {
    vi.stubGlobal('Notification', { permission: 'granted' })
    window.history.replaceState(null, '', '/settings')
    render(<Settings theme="system" onThemeChange={() => undefined} />)
    expect(await screen.findByText('2 sur 2 activées')).toBeTruthy()
    expect(screen.getByText('Lyon')).toBeTruthy()
    expect(screen.getByText('Automatique')).toBeTruthy()
    expect(screen.getByText('Connecté')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /COROS/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Réglages COROS')).toBeTruthy()
    expect(window.location.search).toBe('?section=coros')
  })

  it('signale en tête des notifications bloquées sur ce téléphone', async () => {
    vi.stubGlobal('Notification', { permission: 'denied' })
    window.history.replaceState(null, '', '/settings')
    render(<Settings theme="light" onThemeChange={() => undefined} />)
    expect(screen.getByText('Les notifications sont bloquées sur ce téléphone')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Activer' }))
    expect(within(await screen.findByRole('dialog')).getByText('Réglages des notifications')).toBeTruthy()
  })

  it('change le thème depuis Apparence', async () => {
    const change = vi.fn()
    window.history.replaceState(null, '', '/settings?section=appearance')
    render(<Settings theme="light" onThemeChange={change} />)
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('radio', { name: /Sombre/ }))
    expect(change).toHaveBeenCalledWith('dark')
  })
})
