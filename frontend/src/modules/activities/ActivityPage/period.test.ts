import { describe, expect, it } from 'vitest'

import type { ActivitySummary } from '../../../core/activities'
import { deltaLabel, familyCounts, measureOf, periodBuckets, periodRange, totalsLine, totalsOf } from './period'

const TODAY = new Date('2026-12-17T10:00:00') // jeudi

const activity = (start: string, km: number | null, sport = 'Course extérieure', minutes = 60): ActivitySummary => ({
  provider: 'coros',
  provider_activity_id: start,
  name: 'Sortie',
  sport_type: sport,
  start_at: start,
  distance_m: km === null ? null : km * 1000,
  moving_time_seconds: minutes * 60,
})

const totals = (km: number, minutes = 0) => ({ count: 1, distanceM: km * 1000, durationSeconds: minutes * 60, elevationM: 0 })


describe('période des activités', () => {
  it('compte sept jours entiers, et autant avant', () => {
    const { start, previousStart } = periodRange('7d', TODAY)
    expect(start).toEqual(new Date(2026, 11, 11))
    expect(previousStart).toEqual(new Date(2026, 11, 4))
    expect(periodRange('all', TODAY).start).toBeNull()
  })

  it('donne une barre par jour, vides compris, dont la somme est le total', () => {
    const list = [activity('2026-12-17T07:00:00', 9), activity('2026-12-16T18:00:00', 5), activity('2026-12-16T07:00:00', 3)]
    const bars = periodBuckets(list, '7d', TODAY)
    expect(bars.map(bar => bar.label)).toEqual(['V', 'S', 'D', 'L', 'M', 'M', 'J'])
    expect(bars.map(bar => bar.distanceM)).toEqual([0, 0, 0, 0, 0, 8000, 9000])
    expect(bars[6]).toMatchObject({ current: true, title: 'jeudi 17 décembre', count: 1 })
  })

  it('regroupe par semaine, par mois puis par année', () => {
    expect(periodBuckets([], '30d', TODAY).map(bar => bar.label)).toEqual(['16–22', '23–29', '30–6', '7–13', '14–20'])
    const quarter = periodBuckets([], '3m', TODAY)
    expect(quarter).toHaveLength(14)
    expect(quarter.filter(bar => bar.label).map(bar => bar.title)).toEqual([
      'semaine du 21 sept.', 'semaine du 19 oct.', 'semaine du 16 nov.', 'semaine du 14 déc.',
    ])
    expect(periodBuckets([], '6m', TODAY)).toHaveLength(7)
    expect(periodBuckets([], '1y', TODAY)).toHaveLength(13)
    expect(periodBuckets([activity('2023-05-01T08:00:00', 5)], 'all', TODAY).map(bar => bar.label)).toEqual(['2023', '2024', '2025', '2026'])
    expect(periodBuckets([activity('2026-10-01T08:00:00', 5)], 'all', TODAY)).toHaveLength(3)
    expect(periodBuckets([], 'all', TODAY)).toEqual([])
  })

  it('affiche le temps quand aucune sortie n’a de distance', () => {
    const strength = totalsOf([activity('2026-12-16T18:00:00', null, 'Renforcement musculaire', 45)])
    expect(measureOf(strength)).toBe('duration')
    expect(totalsLine(strength, 'duration')).toBe('1 sortie')
    expect(deltaLabel(strength, totals(0, 30), 'duration')).toBe('+15 min')
  })

  it('compare à la période d’avant, sauf s’il n’y a rien avant', () => {
    expect(deltaLabel(totals(45.7), totals(42.5), 'distance')).toBe('+3 km')
    expect(deltaLabel(totals(30), totals(42), 'distance')).toBe('−12 km')
    expect(deltaLabel(totals(30.2), totals(30), 'distance')).toBe('Pareil')
    expect(deltaLabel(totals(30), totals(0), 'distance')).toBeNull()
  })

  it('compte les sports par famille et garde le sport choisi même absent', () => {
    const list = [activity('2026-12-17T07:00:00', 9, 'Run'), activity('2026-12-16T07:00:00', 9), activity('2026-12-15T07:00:00', 9, 'TrailRun')]
    expect(familyCounts(list, 'all')).toEqual([['run', 2], ['trail', 1]])
    expect(familyCounts(list, 'bike')).toEqual([['run', 2], ['trail', 1], ['bike', 0]])
  })
})
