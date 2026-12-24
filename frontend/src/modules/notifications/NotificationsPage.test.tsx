import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'

const today = new Date()
today.setHours(9, 0, 0, 0)
const yesterday = new Date(today)
yesterday.setDate(today.getDate() - 1)

const markNotificationRead = vi.fn(async (_id: string) => undefined)
const markAllNotificationsRead = vi.fn(async () => undefined)

vi.mock('./notificationsApi', () => ({
  fetchNotifications: vi.fn(async () => ({
    items: [
      { id: 'a', title: 'Ce matin · forme 92/100', body: 'Récupération complète.', category: 'coaching', severity: 'info', url: '/', created_at: today.toISOString(), read_at: null },
      { id: 'b', title: 'Nouvelle erreur OpenCoach', body: 'TypeError', category: 'system', severity: 'error', url: '/admin?section=journal', created_at: today.toISOString(), read_at: '2026-01-01' },
      { id: 'c', title: 'Séance de demain', body: 'Endurance facile.', category: 'training', severity: 'info', url: '/training/x', created_at: yesterday.toISOString(), read_at: null },
    ],
    total: 3, unread_count: 2, limit: 100, offset: 0,
  })),
  markNotificationRead: (id: string) => markNotificationRead(id),
  markAllNotificationsRead: () => markAllNotificationsRead(),
  deleteNotification: vi.fn(async () => undefined),
  deleteAllNotifications: vi.fn(async () => undefined),
}))

import { NotificationsPage } from './NotificationsPage'

const renderPage = () => render(<ToastProvider><NotificationsPage /></ToastProvider>)

describe('NotificationsPage', () => {
  afterEach(cleanup)

  it('range par jour et filtre par type', async () => {
    renderPage()
    expect(await screen.findByRole('region', { name: 'Aujourd’hui' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Hier' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Système' }))
    expect(screen.queryByText('Séance de demain')).toBeNull()
    expect(screen.getByText('Nouvelle erreur OpenCoach')).toBeTruthy()
  })

  it('ouvre un message en entier, le marque lu et mène où il faut', async () => {
    // Téléphone : le message s'ouvre dans un panneau.
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /Séance de demain/ }))
    const panel = await screen.findByRole('dialog', { name: 'Séance de demain' })
    expect(within(panel).getByRole('button', { name: 'Voir la séance' })).toBeTruthy()
    expect(markNotificationRead).toHaveBeenCalledWith('c')
    vi.unstubAllGlobals()
  })

  it('marque tout comme lu', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Options des notifications' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Tout marquer comme lu' }))
    expect(markAllNotificationsRead).toHaveBeenCalled()
    expect(await screen.findByText('Tout est lu')).toBeTruthy()
  })
})
