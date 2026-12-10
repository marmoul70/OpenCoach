import { describe, expect, it } from 'vitest'

import { pageFromLocation } from '../../app/routes'
import { parseRacePath, racePath } from './raceRoute'

describe('raceRoute', () => {
  it('donne une adresse à chaque course', () => {
    expect(racePath('abc-1')).toBe('/races/abc-1')
    expect(racePath(null)).toBe('/races')
    expect(parseRacePath('/races/abc-1')).toBe('abc-1')
    expect(parseRacePath('/races/abc-1/')).toBe('abc-1')
    expect(parseRacePath('/races')).toBeNull()
    expect(pageFromLocation({ pathname: '/races/abc-1', search: '' })).toBe('races')
    expect(pageFromLocation({ pathname: '/nutrition', search: '' })).toBe('nutrition')
  })
})
