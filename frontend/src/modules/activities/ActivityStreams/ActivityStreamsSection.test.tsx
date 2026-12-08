import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { ActivityStreamsView } from '../../../core/activities'
import { ActivityStreamsSection } from './ActivityStreamsSection'
import { buildChartPaths, formatClock, formatPace, paceFromSpeed } from './format'

afterEach(cleanup)

const view: ActivityStreamsView = {
  available: true,
  laps: [
    { label: 'Tour 1', type: 'LAP', distance_m: 1000, moving_time_seconds: 300, elapsed_time_seconds: 300, average_speed_mps: 1000 / 300, average_heart_rate: 140.4, max_heart_rate: 150, average_cadence: 176, elevation_gain_m: 12 },
    { label: 'Tour 2', type: 'LAP', distance_m: 1000, moving_time_seconds: 330, elapsed_time_seconds: 335, average_speed_mps: 1000 / 330, average_heart_rate: 150, max_heart_rate: 158, average_cadence: 174, elevation_gain_m: null },
  ],
  heart_rate_zones: [
    { zone: 'Z1', min_bpm: null, max_bpm: 144, seconds: 600, percent: 60 },
    { zone: 'Z2', min_bpm: 145, max_bpm: 153, seconds: 400, percent: 40 },
  ],
  chart: [
    { time_seconds: 0, distance_m: 0, heart_rate: 120, pace_seconds_per_km: 360 },
    { time_seconds: 300, distance_m: 1000, heart_rate: 145, pace_seconds_per_km: 300 },
    { time_seconds: 630, distance_m: 2000, heart_rate: 155, pace_seconds_per_km: null },
  ],
}

describe('ActivityStreamsSection', () => {
  it('affiche la courbe, les zones et les tours', () => {
    const { container } = render(<ActivityStreamsSection view={view} />)

    expect(screen.getByText('Courbe de la sortie')).toBeTruthy()
    expect(container.querySelector('[data-series="heart-rate"]')?.getAttribute('d')).toMatch(/^M0\.0 /)
    expect(screen.getByText('Temps par zone FC')).toBeTruthy()
    expect(screen.getByText('≤ 144 bpm')).toBeTruthy()
    expect(screen.getByText('145–153 bpm')).toBeTruthy()
    expect(screen.getByText('10:00')).toBeTruthy()
    expect(screen.getByText('Tours')).toBeTruthy()
    expect(screen.getByText('5:00 /km')).toBeTruthy()
    expect(screen.getByText('5:30 /km')).toBeTruthy()
    expect(screen.getByText('140')).toBeTruthy()
  })

  it("n'affiche rien sans détail", () => {
    const { container } = render(<ActivityStreamsSection view={{ available: false, laps: [], heart_rate_zones: [], chart: [] }} />)
    expect(container.innerHTML).toBe('')
  })

  it("masque le tableau d'un seul tour", () => {
    render(<ActivityStreamsSection view={{ ...view, laps: view.laps.slice(0, 1) }} />)
    expect(screen.queryByText('Tours')).toBeNull()
  })
})

describe('format', () => {
  it('formate allure et durée', () => {
    expect(formatPace(325)).toBe('5:25 /km')
    expect(formatPace(null)).toBe('—')
    expect(paceFromSpeed(0.2)).toBeNull()
    expect(formatClock(3725)).toBe('1:02:05')
  })

  it("coupe la courbe d'allure aux arrêts", () => {
    const paths = buildChartPaths(view.chart, 100, 50)
    expect(paths.pace.split('M').length - 1).toBe(1)
    expect(paths.duration).toBe(630)
  })
})
