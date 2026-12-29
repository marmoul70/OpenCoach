import { describe, expect, it } from 'vitest'

import { greetingFor, greetingTitle } from './greeting'

const at = (hour: number, minute = 0) => new Date(2026, 11, 29, hour, minute)

describe('salutation du titre', () => {
  it('suit le moment de la journée', () => {
    expect(greetingFor(at(4, 59))).toBe('Bonsoir')
    expect(greetingFor(at(5))).toBe('Bonjour')
    expect(greetingFor(at(11, 59))).toBe('Bonjour')
    expect(greetingFor(at(12))).toBe('Bon après-midi')
    expect(greetingFor(at(17, 59))).toBe('Bon après-midi')
    expect(greetingFor(at(18))).toBe('Bonsoir')
    expect(greetingFor(at(23, 30))).toBe('Bonsoir')
  })

  it('ajoute le prénom s’il est connu', () => {
    expect(greetingTitle(at(20), 'Camille')).toBe('Bonsoir Camille')
    expect(greetingTitle(at(9), null)).toBe('Bonjour')
  })
})
