import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { HealthSection } from './HealthSection'
import { gaugeTone } from './healthText'

const report = {
  status: 'error',
  headline: 'À régler : tâches automatiques.',
  checked_at: '2026-06-10T12:00:00+00:00',
  version: '9.9.9',
  server_uptime: '5 h 07',
  machine_uptime: '3 jours 4 h',
  gauges: [{ id: 'disk', label: 'Disque', percent: 29, detail: '8,7 Go / 30 Go' }],
  checks: [
    { id: 'disk', label: 'Disque', status: 'ok', detail: '19 Go libres.', group: 'machine' },
    { id: 'tasks', label: 'Tâches automatiques', status: 'error', detail: 'En échec : Synchro.', group: 'services' },
  ],
}

describe('HealthSection', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => report })))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('montre l’état général, les jauges et les contrôles par groupe', async () => {
    render(<HealthSection />)
    expect(await screen.findByText('À régler : tâches automatiques.')).toBeTruthy()
    expect(screen.getByRole('meter', { name: 'Disque utilisé' }).getAttribute('aria-valuenow')).toBe('29')
    const machine = screen.getByRole('region', { name: 'La machine' })
    expect(within(machine).getByText('19 Go libres.')).toBeTruthy()
  })

  it('une ligne à régler ouvre sa rubrique', async () => {
    const listener = vi.fn()
    window.addEventListener('popstate', listener)
    render(<HealthSection />)
    fireEvent.click(await screen.findByRole('button', { name: /Tâches automatiques/ }))
    expect(window.location.search).toBe('?section=tasks')
    expect(listener).toHaveBeenCalled()
    window.removeEventListener('popstate', listener)
  })

  it('jauge orange dès 85 %, rouge dès 95 %', () => {
    expect([gaugeTone(50), gaugeTone(85), gaugeTone(95)]).toEqual(['ok', 'warning', 'error'])
  })
})
