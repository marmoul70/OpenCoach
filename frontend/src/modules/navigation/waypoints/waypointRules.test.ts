import { describe, expect, it } from 'vitest'

import { cleanName, nextWaypointName, snapToTrack } from './waypointRules'

describe('repères du parcours', () => {
  const track: [number, number, number | null][] = [[47, 6, null], [47.001, 6, null], [47.002, 6, null]]

  it('pose le repère sur le tracé le plus proche', () => {
    expect(snapToTrack([47.0011, 6.0002], track)).toEqual([47.001, 6])
  })

  it('le laisse où il est touché, loin du tracé', () => {
    expect(snapToTrack([47.001, 6.01], track)).toEqual([47.001, 6.01])
  })

  it('propose début de côte, puis haut, puis un numéro', () => {
    expect(nextWaypointName([])).toBe('Début côte')
    expect(nextWaypointName([{ name: 'Début côte', latitude: 0, longitude: 0 }])).toBe('Haut côte')
    expect(nextWaypointName([
      { name: 'Début côte', latitude: 0, longitude: 0 },
      { name: 'Haut côte', latitude: 0, longitude: 0 },
    ])).toBe('Repère 3')
  })

  it('nettoie le nom', () => {
    expect(cleanName('  Ravito   eau  ')).toBe('Ravito eau')
    expect(cleanName('x'.repeat(50))).toHaveLength(30)
  })
})
