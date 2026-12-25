import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CompareButton } from './CompareButton'
import { signedGap, smooth } from './compareMath'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const card = (id: string, name: string, date: string, seconds: number) => ({
  id, provider: 'coros', provider_activity_id: id, name, date, sport_type: 'Run', distance_km: 10,
  moving_seconds: seconds, pace_s_per_km: seconds / 10, elevation_gain_m: 120, average_heart_rate: 150, average_cadence: 172,
})

describe('CompareButton', () => {
  it('choisit une sortie au même endroit et montre la comparaison', async () => {
    const points = Array.from({ length: 30 }, (_, index) => ({ km: index / 10, pace_a: 300, pace_b: 310, hr_a: 150, hr_b: 152, gap_s: index }))
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(
      url.endsWith('/compare-candidates')
        ? { same_place: [card('b', 'Boucle du parc', '2027-02-01', 3100)], recent: [card('c', 'Footing', '2027-02-20', 3300)] }
        : {
            a: card('a', 'Boucle du parc', '2027-03-01', 3000), b: card('b', 'Boucle du parc', '2027-02-01', 3100), same_route: true,
            summary: 'Sur ce parcours, cette sortie est 1 min 40 plus rapide que l’autre.', points,
            segments: [{ kind: 'climb', start_km: 2.1, end_km: 2.6, elevation_m: 30, seconds_a: 180, seconds_b: 205 }],
          },
    )))
    vi.stubGlobal('fetch', fetchMock)
    const onOpen = vi.fn()
    render(<CompareButton activityId="a" onOpenActivity={onOpen} />)
    fireEvent.click(screen.getByLabelText('Comparer avec une autre sortie'))
    expect(await screen.findByRole('region', { name: 'Au même endroit' })).toBeTruthy()
    fireEvent.click(screen.getAllByText('Boucle du parc')[0])
    expect(await screen.findByText(/1 min 40 plus rapide/)).toBeTruthy()
    expect(screen.getByText('Avance ou retard au fil des km')).toBeTruthy()
    expect(screen.getByText('−25 s')).toBeTruthy()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/activities/a/compare/b')
    fireEvent.click(screen.getByText(/Ouvrir la sortie du/))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }))
  })

  it('lisse et signe les écarts', () => {
    expect(smooth([1, null, 3, 5, 7], 1)).toEqual([1, null, 4, 5, 6])
    expect(signedGap(180, 205)).toBe('−25 s')
    expect(signedGap(250, 180)).toBe('+1 min 10')
    expect(signedGap(100, 100.4)).toBe('=')
  })
})
