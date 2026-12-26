import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../../components/ui/ToastProvider'

const route = {
  route_id: 'r1', name: 'Boucle des crêtes', distance_km: 10.2, elevation_gain_m: 240, elevation_loss_m: 238,
  track: [[45, 5, 300], [45.01, 5, 320], [45.02, 5, 310]], sent_to_coros: false,
}
const api = vi.hoisted(() => ({ current: null as unknown, attach: vi.fn(), detach: vi.fn() }))

vi.mock('./TrackMap', () => ({ TrackMap: () => <div>carte</div> }))
vi.mock('../../../core/integrations/watchLinks', () => ({ useWatchLinks: () => ({ coros: true, intervals: false }) }))
vi.mock('../../navigation/ElevationProfile', () => ({ ElevationProfile: () => <div>profil</div> }))
vi.mock('../../navigation/routeApi', () => ({
  fetchRoutes: vi.fn(async () => [{ id: 'r1', name: 'Boucle des crêtes', distance_km: 10.2, elevation_gain_m: 240, elevation_loss_m: 238, preview: [[45, 5], [45.02, 5]], updated_at: '' }]),
  importGpx: vi.fn(),
  saveRoute: vi.fn(),
}))
vi.mock('./sessionRouteApi', () => ({
  SESSION_ROUTE_CHANGED: 'opencoach:session-route-changed',
  fetchSessionRoute: vi.fn(async () => api.current),
  attachSessionRoute: async (sessionId: string, routeId: string) => {
    api.attach(sessionId, routeId)
    api.current = route
    window.dispatchEvent(new CustomEvent('opencoach:session-route-changed', { detail: sessionId }))
  },
  detachSessionRoute: async (sessionId: string) => {
    api.detach(sessionId)
    api.current = null
    window.dispatchEvent(new CustomEvent('opencoach:session-route-changed', { detail: sessionId }))
  },
}))

import { SessionRouteCard } from './SessionRouteCard'

const renderCard = (editable = true) => render(<ToastProvider><SessionRouteCard sessionId="s1" title="Endurance facile" editable={editable} /></ToastProvider>)

describe('SessionRouteCard', () => {
  afterEach(() => {
    cleanup()
    api.current = null
  })

  it('choisit un parcours, puis le montre avec ce qui partira dans COROS', async () => {
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Choisir un parcours' }))
    const panel = await screen.findByRole('dialog', { name: 'Parcours de la séance' })
    await act(async () => { fireEvent.click(await within(panel).findByRole('button', { name: /Boucle des crêtes/ })) })
    expect(api.attach).toHaveBeenCalledWith('s1', 'r1')
    expect(await screen.findByText('carte')).toBeTruthy()
    expect(screen.getByText(/10,2 km · 240 m D\+/)).toBeTruthy()
    expect(screen.getByText(/Partira dans « Parcours » de l’application COROS la veille/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Options du parcours' }))
    await act(async () => { fireEvent.click(screen.getByRole('menuitem', { name: /^Retirer de la séance/ })) })
    expect(api.detach).toHaveBeenCalledWith('s1')
    expect(await screen.findByRole('button', { name: 'Choisir un parcours' })).toBeTruthy()
  })

  it('séance faite sans parcours : rien ; avec parcours : la carte seule', async () => {
    const { container } = renderCard(false)
    await act(async () => {})
    expect(container.textContent).toBe('')
    cleanup()
    api.current = { ...route, sent_to_coros: true }
    renderCard(false)
    expect(await screen.findByText('carte')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Options du parcours' }))
    expect(screen.getByRole('menuitem', { name: /^Ouvrir dans Navigation/ })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: /^Retirer/ })).toBeNull()
    expect(screen.queryByText(/COROS/)).toBeNull()
  })
})
