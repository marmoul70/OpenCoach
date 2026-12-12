import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EnduranceCard } from './EnduranceCard'

function mockResponse(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) }))
}

const outing = (day: string, drift_percent: number) => ({ day, minutes: 95, drift_percent, temperature_c: 9.6, hot: false })

describe('EnduranceCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche l’avis du coach et la courbe', async () => {
    mockResponse({
      outings: [outing('2026-10-01', 6), outing('2026-11-01', 4), outing('2026-12-01', 1)],
      recent_percent: 4, previous_percent: null, message: 'Tu tiens bien la durée.',
    })
    render(<EnduranceCard />)
    expect(await screen.findByText('Tu tiens bien la durée.')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Dérive cardiaque de tes sorties longues' })).toBeTruthy()
  })

  it('explique ce qu’il manque sans assez de sorties', async () => {
    mockResponse({ outings: [outing('2026-12-01', 1)], recent_percent: null, previous_percent: null, message: null })
    render(<EnduranceCard />)
    expect(await screen.findByText(/Il faut au moins 3 sorties/)).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })
})
