import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RaceDebrief } from '../raceDebriefApi'
import { RaceDebriefSection } from './RaceDebriefSection'

const debrief: RaceDebrief = {
  race_id: 'race-1',
  status: 'completed',
  distance_km: 21.3,
  verdict: 'ahead',
  headline: 'Objectif battu : 1 h 55 pour 2 h visées (5 min de mieux).',
  race_minutes: 115,
  target_minutes: 120,
  estimated_time_min_minutes: 110,
  estimated_time_max_minutes: 130,
  delta_target_minutes: -5,
  stop_minutes: 6,
  sections: [
    { index: 1, kind: 'climb', start_km: 0, end_km: 5, planned_minutes: 40, actual_minutes: 46, delta_minutes: 6 },
    { index: 2, kind: 'descent', start_km: 5, end_km: 10, planned_minutes: 30, actual_minutes: 26, delta_minutes: -4 },
  ],
  pacing: { first_half_minutes: 50, second_half_minutes: 65, split_ratio: 1.3, planned_split_ratio: 1.05 },
  activity_notes: ['Intensité de ta course : 20 % du temps en Z1–Z2, 50 % en Z3, 30 % en Z4–Z5.'],
  highlights: ['Le départ était sans doute trop rapide.'],
  recovery: { easy_days: 4, intensity_from: '2027-02-11', items: ['J+1 et J+2 : repos.'] },
  next_race: {
    id: 'race-2', name: 'Trail des reculées', date: '2027-04-04',
    estimated_time_min_minutes: 300, estimated_time_max_minutes: 340, target_time_minutes: null, verdict: null,
  },
}

describe('RaceDebriefSection', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => debrief }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche le verdict, les tronçons, la récupération et la prochaine course', async () => {
    render(<RaceDebriefSection raceId="race-1" />)

    expect(await screen.findByText('Objectif battu')).toBeTruthy()
    expect(screen.getByText(debrief.headline)).toBeTruthy()
    expect(screen.getByText('−5 min')).toBeTruthy()
    expect(screen.getByText(/Intensité de ta course/)).toBeTruthy()
    expect(screen.getByText('+6 min')).toBeTruthy()
    expect(screen.getByText('−4 min')).toBeTruthy()
    expect(screen.getByText('+30 % (prévu +5 %)')).toBeTruthy()
    expect(screen.getByText('Récupération : 4 jours faciles')).toBeTruthy()
    expect(screen.getByText(/jeudi 11 février/)).toBeTruthy()
    expect(screen.getByText('Trail des reculées')).toBeTruthy()
    expect(screen.getByText(/5 h à 5 h 40/)).toBeTruthy()
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toBe('/api/races/race-1/debrief')
  })

  it('résume un abandon sans juger l’objectif', async () => {
    const dnf = { ...debrief, status: 'abandoned', verdict: null, headline: 'Abandon au km 14 après 1 h 55.', distance_km: 14, delta_target_minutes: null, pacing: null, sections: [] }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => dnf }))
    render(<RaceDebriefSection raceId="race-1" />)

    expect(await screen.findByText('DNF')).toBeTruthy()
    expect(screen.getByText('14 km')).toBeTruthy()
    expect(screen.queryByText('Objectif')).toBeNull()
  })
})
