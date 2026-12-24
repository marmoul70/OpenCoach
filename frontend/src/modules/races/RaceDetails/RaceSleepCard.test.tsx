import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceSleepCard } from './RaceSleepCard'

afterEach(() => vi.unstubAllGlobals())

describe('RaceSleepCard', () => {
  it('affiche les nuits, le coucher de la veille et le sommeil mesuré', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      usual_minutes: 420, usual_measured: true, wake_at: '06:00',
      nights: [
        { morning: '2027-03-12', label: 'Trois nuits avant', target_minutes: 450, advice: 'Vise 7 h 30.', bedtime: null, measured_minutes: 465, score: 81 },
        { morning: '2027-03-14', label: 'La nuit d’avant', target_minutes: 420, advice: 'Réveil à 6 h.', bedtime: '22:45', measured_minutes: null, score: null },
      ],
    }))))
    render(<RaceSleepCard raceId="r1" />)
    expect(await screen.findByText('Coucher 22 h 45')).toBeTruthy()
    expect(screen.getByText('Vise 7 h 30')).toBeTruthy()
    expect(screen.getByText(/Dormi : 7 h 45 · score 81 %/)).toBeTruthy()
    expect(screen.getByText(/Tu dors 7 h d’habitude/)).toBeTruthy()
  })
})
