import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BestEffortsCard } from './BestEffortsCard'
import { RegularityCard } from './RegularityCard'
import { shoeWear } from './shoeWear'
import { formatEffort } from './statsApi'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function answer(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }))
}

describe('widgets', () => {
  it('usure : durée de vie par défaut et alerte à 85 %', () => {
    const shoe = { id: 's', model: 'Paire', active: true, preferred: false, distanceKm: 700 }
    expect(shoeWear(shoe)).toEqual({ share: 0.875, life: 800, worn: true, over: false })
    expect(shoeWear({ ...shoe, maxDistanceKm: 1000 }).worn).toBe(false)
  })

  it('formate les temps', () => {
    expect(formatEffort(238)).toBe('3:58')
    expect(formatEffort(6432)).toBe('1:47:12')
  })

  it('régularité : une case par jour et la série en cours', async () => {
    const days = Array.from({ length: 14 }, (_, index) => ({
      day: `2026-12-${String(index + 1).padStart(2, '0')}`, load: index % 2 ? 50 : 0, level: index % 2 ? 2 : 0,
    }))
    answer({ days, streak_weeks: 2, active_days: 7 })
    render(<RegularityCard />)
    expect(await screen.findByText('2 semaines d’affilée')).toBeTruthy()
    expect(screen.getByRole('img').children).toHaveLength(14)
  })

  it('meilleurs temps : temps et date du record', async () => {
    answer({
      year: 2026,
      efforts: [{
        label: '5 km', distance_m: 5000, duration_seconds: 1351, day: '2026-11-03', activity_id: 'a',
        provider: 'coros', provider_activity_id: '42', monthly: [1450, 1420, 1351],
      }],
    })
    render(<BestEffortsCard />)
    expect(await screen.findByText('22:31')).toBeTruthy()
    expect(screen.getByText('Tes meilleurs temps 2026')).toBeTruthy()
  })
})
