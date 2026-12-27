import { describe, expect, it } from 'vitest'

import { dayLine, weekKey } from './optionalStrength'

describe('renfo en option', () => {
  it('range la proposition dans la semaine de son jour', () => {
    expect(weekKey('2027-01-08')).toBe('2027-01-04')
    expect(weekKey('2027-01-10')).toBe('2027-01-04')
    expect(weekKey('2027-01-04')).toBe('2027-01-04')
  })

  it('dit le jour comme on le dit', () => {
    const today = new Date('2027-01-06T09:00:00')
    expect(dayLine('2027-01-06', today)).toBe('Aujourd’hui')
    expect(dayLine('2027-01-07', today)).toBe('Demain')
    expect(dayLine('2027-01-08', today)).toBe('Vendredi 8')
  })
})
