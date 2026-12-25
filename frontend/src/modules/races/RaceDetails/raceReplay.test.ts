import { describe, expect, it } from 'vitest'

import { gapCurve, gapDomain, gapText } from './raceReplay'

const section = (index: number, start: number, end: number, delta: number) => ({
  index, kind: 'flat' as const, start_km: start, end_km: end, planned_minutes: 10, actual_minutes: 10 + delta, delta_minutes: delta,
})

describe('raceReplay', () => {
  it('cumule les écarts tronçon par tronçon', () => {
    const points = gapCurve([section(1, 0, 4, -1.5), section(2, 4, 7, 4), section(3, 7, 10, 2.25)])
    expect(points).toEqual([{ km: 0, delta: 0 }, { km: 4, delta: -1.5 }, { km: 7, delta: 2.5 }, { km: 10, delta: 4.8 }])
    expect(gapDomain(points)).toEqual({ low: -2, high: 4.8 })
  })

  it('dit l’écart simplement', () => {
    expect(gapText(0.4)).toBe('Pile dans le plan')
    expect(gapText(6.2)).toBe('6 min de retard')
    expect(gapText(-2)).toBe('2 min d’avance')
    expect(gapText(75)).toBe('1 h 15 de retard')
  })
})
