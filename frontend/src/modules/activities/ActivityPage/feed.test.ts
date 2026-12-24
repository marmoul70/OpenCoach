import {
  describe,
  expect,
  it,
} from 'vitest'

import type {
  ActivitySummary,
} from '../../../core/activities'

import {
  activityMetrics,
  groupByWeek,
  weekTitle,
} from './feed'

import {
  sportFamily,
} from './sport'


function activity(
  start: string,
  overrides: Partial<ActivitySummary> = {},
): ActivitySummary {
  return {
    provider: 'coros',
    provider_activity_id: start,
    name: 'Sortie',
    sport_type: 'Course extérieure',
    start_at: start,
    start_at_local: start,
    ...overrides,
  }
}


describe('fil des activités', () => {
  it('regroupe les sorties triées par semaine (lundi)', () => {
    const weeks = groupByWeek([
      activity('2026-12-08T09:00:00'),
      activity('2026-12-07T09:00:00'),
      activity('2026-12-05T09:00:00'),
      activity('2026-11-24T09:00:00'),
    ])

    expect(weeks.map((week) => [week.monday, week.activities.length])).toEqual([
      ['2026-12-07', 2],
      ['2026-11-30', 1],
      ['2026-11-23', 1],
    ])
  })

  it('nomme la semaine en cours, la précédente, puis par date', () => {
    const today = new Date('2026-12-08T10:00:00')

    expect(weekTitle('2026-12-07', today)).toBe('Cette semaine')
    expect(weekTitle('2026-11-30', today)).toBe('Semaine dernière')
    expect(weekTitle('2026-11-23', today)).toBe('Semaine du 23 novembre')
  })

  it('affiche distance, durée, allure et D+ pour une course', () => {
    const metrics = activityMetrics(activity('2026-12-08T09:00:00', {
      distance_m: 12500,
      moving_time_seconds: 3750,
      elevation_gain_m: 240,
      average_heart_rate: 148,
    }))

    expect(metrics).toEqual([
      { label: 'Distance', value: '12,5', unit: 'km' },
      { label: 'Durée', value: '1 h 03' },
      { label: 'Allure', value: '5:00', unit: '/km' },
      { label: 'D+', value: '240', unit: 'm' },
    ])
  })

  it("n'affiche pas d'allure pour le vélo ni de distance nulle", () => {
    const metrics = activityMetrics(activity('2026-12-08T09:00:00', {
      sport_type: "Vélo d'intérieur",
      distance_m: 0,
      moving_time_seconds: 2700,
      average_heart_rate: 131,
    }))

    expect(metrics.map((metric) => metric.label)).toEqual(['Durée', 'FC moy.'])
  })

  it('range les libellés des fournisseurs par famille', () => {
    expect(sportFamily('TrailRun')).toBe('trail')
    expect(sportFamily('Course extérieure')).toBe('run')
    expect(sportFamily('VirtualRide')).toBe('bike')
    expect(sportFamily('Entraînement hybride')).toBe('strength')
    expect(sportFamily('EBikeRide')).toBe('bike')
    expect(sportFamily('Natation piscine')).toBe('swim')
    expect(sportFamily('Renforcement musculaire')).toBe('strength')
    expect(sportFamily('Marche')).toBe('walk')
    expect(sportFamily('Football')).toBe('other')
  })
})
