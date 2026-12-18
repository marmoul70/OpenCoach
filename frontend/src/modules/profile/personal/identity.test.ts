import { describe, expect, it } from 'vitest'

import { ageOn, formatDay, initials, memberSince, nextBirthday } from './identity'

describe('profil perso', () => {
  it('calcule l’âge et le prochain anniversaire', () => {
    const today = new Date(2026, 11, 18)
    expect(ageOn('1990-03-12', today)).toBe(36)
    expect(ageOn('1990-12-19', today)).toBe(35)
    expect(ageOn('', today)).toBeNull()
    expect(nextBirthday('1990-12-18', today)).toMatchObject({ days: 0, age: 36 })
    expect(nextBirthday('1990-12-19', today)).toMatchObject({ days: 1, age: 36 })
    expect(nextBirthday('1990-03-12', today)?.days).toBe(84)
    expect(nextBirthday('1990-01-05', today)?.age).toBe(37)
  })

  it('fête un 29 février le 28 hors année bissextile', () => {
    expect(nextBirthday('2000-02-29', new Date(2027, 1, 28))?.days).toBe(0)
    expect(nextBirthday('2000-02-29', new Date(2028, 1, 28))?.days).toBe(1)
  })

  it('écrit les dates et les initiales', () => {
    expect(formatDay('1990-03-12')).toBe('12 mars 1990')
    expect(memberSince('2025-03-04')).toBe('mars 2025')
    expect(initials(' camille ', 'martin')).toBe('CM')
  })
})
