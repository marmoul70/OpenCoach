import { describe, expect, it } from 'vitest'

import type { RaceFuel } from '../races/racePlanApi'
import { clockOf, hourTicks, lanes, needNote, needsByProduct, packing } from './fuelPlan'

const fuel: RaceFuel = {
  carbs_min_per_hour: 62,
  carbs_max_per_hour: 62,
  quantities: [
    { name: 'Gel Test', kind: 'gel', count: 4, product_id: 'g' },
    { name: 'Gel Café', kind: 'gel', count: 2, product_id: 'gc' },
    { name: 'Compote Test', kind: 'compote', count: 3, product_id: 'c' },
    { name: 'Boisson Test', kind: 'drink', count: 3, product_id: 'd' },
  ],
  minutes: 360,
  schedule: [
    { minute: 30, kind: 'gel', name: 'Gel Test', caffeine: false },
    { minute: 85, kind: 'compote', name: 'Compote Test', caffeine: false },
    { minute: 250, kind: 'gel', name: 'Gel Café', caffeine: true },
  ],
  drink_minutes: [0, 120, 240],
  spare_kind: 'gel',
}

describe('plan de ravitaillement', () => {
  it('sépare les gels des compotes sur deux lignes, placés selon la durée', () => {
    const [gels, slow] = lanes(fuel)
    expect(gels.marks.map(mark => mark.name)).toEqual(['Gel Test', 'Gel Café'])
    expect(slow.marks[0].left).toBeCloseTo(85 / 360 * 100)
    expect(lanes({ ...fuel, schedule: [] })).toEqual([])
  })

  it('espace les heures pour une longue course', () => {
    expect(hourTicks(360).map(tick => tick.label)).toEqual(['1 h', '2 h', '3 h', '4 h', '5 h', '6 h'])
    expect(hourTicks(20 * 60).map(tick => tick.label)).toEqual(['3 h', '6 h', '9 h', '12 h', '15 h', '18 h'])
    expect(clockOf(250)).toBe('4:10')
  })

  it('compte le gel de secours une seule fois', () => {
    expect(packing(fuel).map(item => [item.label, item.spare])).toEqual([
      ['5 gels', true], ['2 gels', false], ['3 compotes', false], ['3 doses', false],
    ])
    expect(Object.fromEntries(needsByProduct(fuel))).toEqual({ g: 5, gc: 2, c: 3, d: 3 })
  })

  it('dit ce qui manque pour la course', () => {
    expect(needNote(6, 7)).toEqual({ text: 'Il en manque 1 pour la course', short: true })
    expect(needNote(12, 3)).toEqual({ text: 'Assez pour la course (3)', short: false })
    expect(needNote(null, 3)).toBeNull()
    expect(needNote(4, undefined)).toBeNull()
  })
})
