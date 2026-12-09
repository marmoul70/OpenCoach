import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PreviousEditionSection } from './PreviousEditionSection'

function json(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body })
}

describe('PreviousEditionSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche la comparaison avec l’édition précédente', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({
      previous: { id: 'old', name: 'Trail 2026', date: '2026-06-06', status: 'completed', time_minutes: 162, ranking: 45, distance_km: 21, elevation_gain_m: 900 },
      lines: ['Édition 2026 : 2 h 42 (45e), soit 7:43 /km.', 'Ton objectif : 2 h 30, soit 12 min de mieux.'],
    })))
    render(<PreviousEditionSection raceId="race-1" />)
    expect(await screen.findByText('Ton objectif : 2 h 30, soit 12 min de mieux.')).toBeTruthy()
  })

  it('ne montre rien sans édition précédente', async () => {
    const fetchMock = vi.fn(() => json({ previous: null, lines: [] }))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<PreviousEditionSection raceId="race-1" />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
