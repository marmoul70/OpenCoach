import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LoadMonitoringCard } from './LoadMonitoringCard'

function mockResponse(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) }))
}

describe('LoadMonitoringCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche le rapport, son niveau et la monotonie', async () => {
    mockResponse({
      acwr: 1.42, acwr_level: 'high', monotony: 2.3, monotony_high: true, strain: 1500,
      message: 'Charge en hausse rapide.', ctl: 70, atl: 99,
    })
    render(<LoadMonitoringCard />)
    expect(await screen.findByText('1,42')).toBeTruthy()
    expect(screen.getByText('Hausse rapide')).toBeTruthy()
    expect(screen.getByText(/tes jours se ressemblent trop/)).toBeTruthy()
  })

  it('reste lisible sans données', async () => {
    mockResponse({
      acwr: null, acwr_level: 'unknown', monotony: null, monotony_high: false, strain: null,
      message: 'Pas encore assez de données.', ctl: null, atl: null,
    })
    render(<LoadMonitoringCard />)
    expect(await screen.findByText('Pas encore assez de données.')).toBeTruthy()
  })
})
