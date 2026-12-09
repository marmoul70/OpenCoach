import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const review = {
  year: 2026,
  totals: { distance_km: 823, elevation_gain_m: 13620, minutes: 5629, count: 81 },
  previous: { distance_km: 600, elevation_gain_m: 9000, minutes: 4000, count: 60 },
  months: Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    label: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][index],
    distance_km: index === 4 ? 140 : 50,
    elevation_gain_m: 800,
  })),
  active_weeks: 31,
  elapsed_weeks: 50,
  longest_streak_weeks: 21,
  records: [{ label: 'Plus longue sortie', value: '61,5 km', name: 'Trail des Crêtes', day: '2026-07-11' }],
  races: [],
  other_minutes: 0,
  planned_sessions: 19,
  completed_sessions: 9,
  headline: '2026 : 823 km et 13 620 m de D+ en 81 sorties.',
  highlights: ['Mois le plus chargé : mai (140 km).'],
  advice: ['Fixe-toi une course objectif.'],
  available_years: [2026, 2025],
}
const fetchSeasonReview = vi.fn(async (_year?: number) => review)

vi.mock('./seasonApi', async importOriginal => ({
  ...(await importOriginal<typeof import('./seasonApi')>()),
  fetchSeasonReview: (year?: number) => fetchSeasonReview(year),
}))

import { SeasonReviewPage } from './SeasonReviewPage'

describe('SeasonReviewPage', () => {
  afterEach(cleanup)

  it('affiche les chiffres, le graphique, les records et change de saison', async () => {
    render(<SeasonReviewPage />)
    expect(await screen.findByText(review.headline)).toBeTruthy()
    expect(screen.getByText('+37 % vs 2025')).toBeTruthy()
    expect(screen.getByText('61,5 km')).toBeTruthy()
    expect(screen.getByText('Fixe-toi une course objectif.')).toBeTruthy()

    fireEvent.mouseEnter(screen.getByRole('listitem', { name: 'janvier : 50 km' }))
    expect(screen.getByText('janvier')).toBeTruthy()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2025' } })
    expect(fetchSeasonReview).toHaveBeenLastCalledWith(2025)
  })
})
