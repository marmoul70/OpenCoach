import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RecoveryHeartRateCard } from './RecoveryHeartRateCard'

function mockResponse(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) }))
}

const reading = (day: string, drop_bpm: number) => ({ day, start_bpm: 150, two_min_bpm: 150 - drop_bpm, drop_bpm })

describe('RecoveryHeartRateCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche l’avis du coach et la courbe', async () => {
    mockResponse({
      readings: [reading('2026-12-01', 38), reading('2026-12-05', 36), reading('2026-12-09', 30)],
      recent_drop: 30, usual_drop: 37, trend: 'slower', message: 'Ton cœur redescend moins vite.',
    })
    render(<RecoveryHeartRateCard />)
    expect(await screen.findByText('Ton cœur redescend moins vite.')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Baisse de ta FC en deux minutes après chaque sortie' })).toBeTruthy()
  })

  it('explique que le relevé commence', async () => {
    mockResponse({ readings: [], recent_drop: null, usual_drop: null, trend: null, message: null })
    render(<RecoveryHeartRateCard />)
    expect(await screen.findByText(/Le relevé commence avec tes prochaines sorties/)).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })
})
