import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LongTermTrends } from './LongTermTrends'
import type { TrainingTrends } from './trendsApi'

function week(start: string, km: number, ctl: number | null) {
  return {
    week_start: start, running_km: km, elevation_gain_m: 200, running_minutes: 180, total_minutes: 240,
    sessions: 4, training_load: null, fitness_ctl: ctl, fatigue_atl: ctl ? ctl + 5 : null,
    resting_hr: 50, hrv: 44, pace_at_reference_hr: 300,
  }
}

const trends: TrainingTrends = {
  weeks: [week('2026-11-02', 30, null), week('2026-11-09', 35, 55), week('2026-11-16', 40, 58)],
  fitness: [{ date: '2026-12-08', vo2max: 49, threshold_pace_seconds_per_km: 285 }],
  reference_hr: 150,
  summary: ['Ta forme de fond (CTL) progresse de 3 points.'],
}

describe('LongTermTrends', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => trends }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('affiche le résumé, les graphiques et change de période', async () => {
    render(<LongTermTrends />)

    expect(await screen.findByText('Ta forme de fond (CTL) progresse de 3 points.')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Kilomètres de course par semaine' })).toBeTruthy()
    expect(screen.getByText('Efficacité : allure à 150 bpm')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'VO2max COROS' })).toBeTruthy()
    expect(screen.getAllByText('49').length).toBeGreaterThan(0)
    expect(screen.getByText('Allure seuil : 4:45 /km')).toBeTruthy()
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toBe('/api/training-stats/trends?weeks=26')

    fireEvent.click(screen.getByRole('button', { name: '12 mois' }))
    expect(String(vi.mocked(fetch).mock.calls[1][0])).toBe('/api/training-stats/trends?weeks=52')
  })
})
