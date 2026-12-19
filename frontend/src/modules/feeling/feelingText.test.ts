import { describe, expect, it } from 'vitest'

import { moodTitle, ratingLabel, weekNote } from './feelingText'

const checkin = { id: 'c', date: '2026-12-19', energy_rating: 4, pain_wellness_rating: 5, illness: false, unavailable: false, pain_locations: [], note: null }
const day = (d: string, e: number | null, w: number | null) => ({ day: d, energy_rating: e, pain_wellness_rating: w, illness: false, unavailable: false })

describe('textes du ressenti', () => {
  it('nomme la note et la journée', () => {
    expect(ratingLabel('energy', 1)).toBe('À plat')
    expect(ratingLabel('wellness', 5)).toBe('Aucune gêne')
    expect(moodTitle(null)).toBe('Comment tu te sens ?')
    expect(moodTitle(checkin)).toBe('En forme')
    expect(moodTitle({ ...checkin, pain_wellness_rating: 2 })).toBe('À surveiller')
    expect(moodTitle({ ...checkin, illness: true })).toBe('Malade aujourd’hui')
    expect(moodTitle({ ...checkin, pain_wellness_rating: 3 })).toBe('Correct')
  })

  it('repère un creux dans la semaine', () => {
    expect(weekNote([day('2026-12-14', 5, 5), day('2026-12-15', 5, 5)])).toBeNull()
    expect(weekNote([day('2026-12-14', 5, 5), day('2026-12-15', 5, 4), day('2026-12-16', 4, 5)])).toBe('Une semaine régulière, sans creux.')
    expect(weekNote([day('2026-12-14', 5, 5), day('2026-12-15', 5, 5), day('2026-12-16', 2, 3), day('2026-12-17', 5, 5)])).toBe('Un creux mercredi, vite revenu.')
    expect(weekNote([day('2026-12-14', 5, 5), day('2026-12-15', 5, 5), day('2026-12-16', 5, 5), day('2026-12-17', 2, 2)])).toMatch(/^Un creux aujourd’hui/)
  })
})
