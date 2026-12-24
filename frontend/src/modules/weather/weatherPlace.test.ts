import { describe, expect, it } from 'vitest'

import { homeTown, weatherPlace } from './weatherPlace'

const city = { name: 'Lyon', latitude: 45.76, longitude: 4.84 }

describe('weatherPlace', () => {
  it('prend le domicile quand il est renseigné', () => {
    const place = weatherPlace({ address: '10 Rue de la Paix 75002 Paris', latitude: 48.87, longitude: 2.33 }, city)
    expect(place).toEqual({ name: 'Domicile · Paris', latitude: 48.87, longitude: 2.33, home: true, ready: true })
  })

  it('garde la ville des réglages sans domicile', () => {
    expect(weatherPlace(null, city)).toEqual({ name: 'Lyon', latitude: 45.76, longitude: 4.84, home: false, ready: true })
  })

  it('lit la commune après le code postal', () => {
    expect(homeTown('Rue du Lac 62520 Le Touquet-Paris-Plage')).toBe('Le Touquet-Paris-Plage')
    expect(homeTown('Quelque part')).toBeNull()
  })
})
