import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fetchTunnel = vi.fn()
const saveTunnelToken = vi.fn()
const restartTunnel = vi.fn()
const stopTunnel = vi.fn()
vi.mock('./tunnelApi', () => ({
  fetchTunnel: () => fetchTunnel(),
  saveTunnelToken: (token: string) => saveTunnelToken(token),
  restartTunnel: () => restartTunnel(),
  stopTunnel: () => stopTunnel(),
}))

import { TunnelSection } from './TunnelSection'
import { tunnelHeadline } from './tunnelText'
import type { TunnelState } from './tunnelApi'

const base: TunnelState = {
  installed: true, has_token: false, tunnel_id: null, service: 'inactive', connections: 0, connected: false, legacy_active: false,
}
const connected: TunnelState = { ...base, has_token: true, tunnel_id: 'abcd-1234', service: 'active', connections: 4, connected: true, legacy_active: true }

describe('TunnelSection', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('dit l’état du tunnel dans chaque cas', () => {
    expect(tunnelHeadline({ ...base, installed: false }).label).toBe('Pas installé')
    expect(tunnelHeadline(base).label).toBe('Aucun tunnel')
    expect(tunnelHeadline({ ...base, legacy_active: true }).label).toBe('Géré à l’ancienne')
    expect(tunnelHeadline({ ...base, has_token: true }).label).toBe('Coupé')
    expect(tunnelHeadline({ ...base, has_token: true, service: 'active' }).label).toBe('Connexion…')
    expect(tunnelHeadline(connected).label).toBe('Connecté')
  })

  it('essaie et enregistre le jeton collé', async () => {
    fetchTunnel.mockResolvedValue({ ...base, legacy_active: true })
    saveTunnelToken.mockResolvedValue(connected)
    render(<TunnelSection />)
    const field = await screen.findByLabelText('Jeton du tunnel')
    expect(field.getAttribute('type')).toBe('password')
    const guide = screen.getByRole('region', { name: 'Chez Cloudflare' })
    expect(guide.textContent).toContain('localhost:80')
    expect(guide.textContent).toContain('Ne la lance pas')
    fireEvent.pointerDown(field)
    fireEvent.change(field, { target: { value: 'cloudflared service install eyJxyz' } })
    fireEvent.click(screen.getByRole('button', { name: 'Essayer et enregistrer' }))
    expect((await screen.findByRole('status')).textContent).toBe('Jeton accepté : le tunnel est en place.')
    expect(saveTunnelToken).toHaveBeenCalledWith('cloudflared service install eyJxyz')
    expect((field as HTMLInputElement).value).toBe('')
    expect(screen.getByText('Connecté')).toBeTruthy()
    expect(screen.getByText('sudo systemctl disable --now cloudflared')).toBeTruthy()
  })

  it('montre le refus de Cloudflare', async () => {
    fetchTunnel.mockResolvedValue(base)
    saveTunnelToken.mockRejectedValue(new Error('Cloudflare refuse ce jeton : vérifie que le tunnel existe encore et recopie le jeton.'))
    render(<TunnelSection />)
    const field = await screen.findByLabelText('Jeton du tunnel')
    fireEvent.pointerDown(field)
    fireEvent.change(field, { target: { value: 'eyJfaux' } })
    fireEvent.click(screen.getByRole('button', { name: 'Essayer et enregistrer' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Cloudflare refuse ce jeton')
  })

  it('demande confirmation avant de couper', async () => {
    fetchTunnel.mockResolvedValue(connected)
    stopTunnel.mockResolvedValue({ ...connected, service: 'inactive', connected: false, connections: 0 })
    render(<TunnelSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Couper' }))
    expect(stopTunnel).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find(button => button.textContent === 'Couper')!)
    await waitFor(() => expect(stopTunnel).toHaveBeenCalled())
    expect(await screen.findByText('Tunnel coupé.')).toBeTruthy()
  })
})
