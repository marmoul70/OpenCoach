import { expect, it } from 'vitest'

import { moodOf, weekComparison } from './mood'

const day = (energy: number | null, wellness: number | null, illness = false) => ({
  day: '2026-12-10', energy_rating: energy, pain_wellness_rating: wellness, illness, unavailable: false,
})

it('donne l’humeur du jour, jamais souriante si c’est à surveiller', () => {
  expect(moodOf(day(4, 5))).toEqual({ score: 4.5, watch: false })
  expect(moodOf(day(1, 5))).toEqual({ score: 2.5, watch: true })
  expect(moodOf(day(5, 5, true))).toEqual({ score: 2.5, watch: true })
  expect(moodOf(day(null, null))).toBeNull()
})

it('compare aujourd’hui au reste de la semaine', () => {
  const week = [day(3, 3), day(null, null), day(3, 4), day(3, 3)]
  expect(weekComparison([...week, day(4, 5)])).toBe('Mieux que le reste de ta semaine.')
  expect(weekComparison([...week, day(2, 2)])).toBe('Moins bien que le reste de ta semaine.')
  expect(weekComparison([...week, day(3, 3)])).toBe('Comme le reste de ta semaine.')
  expect(weekComparison([day(3, 3), day(4, 4), day(5, 5)])).toBeNull()
  expect(weekComparison([...week, day(null, null)])).toBeNull()
})
