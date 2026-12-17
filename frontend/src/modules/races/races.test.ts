import { describe, expect, it } from 'vitest'

import { heroCount, heroFigures, profilePoints } from './raceHeroText'
import { buildSeason } from './season'
import type { Race } from './types'

function inDays(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('sv-SE')
}

function race(id: string, days: number, extra: Partial<Race> = {}): Race {
  return {
    id, name: id, location: 'Valombre', date: inDays(days), type: 'trail', priority: 'training', distanceKm: 42,
    status: 'planned', actualResult: { source: 'none' }, ...extra,
  }
}

describe('carte nuit', () => {
  it('compte les jours, puis montre le résultat', () => {
    expect(heroCount(race('a', 51))).toEqual({ prefix: 'J-', value: '51' })
    expect(heroCount(race('a', 0)).value).toBe('Jour J')
    expect(heroCount(race('a', -2)).value).toBe('Courue ?')
    expect(heroCount(race('a', -2, { status: 'completed', actualResult: { source: 'manual', durationMinutes: 372 } })).value).toBe('6 h 12')
    expect(heroCount(race('a', -2, { status: 'not_participated' })).value).toBe('Non courue')
  })

  it('donne les chiffres réels une fois la course courue', () => {
    expect(heroFigures(race('a', 10, { elevationGainM: 1300, targetTimeMinutes: 360 })).map(([label]) => label)).toEqual(['distance', 'D+', 'objectif'])
    const done = heroFigures(race('a', -3, { status: 'completed', actualDistanceKm: 43.2, ranking: 12 }))
    expect(done).toContainEqual(['distance', '43,2 km'])
    expect(done).toContainEqual(['classement', '12e'])
  })

  it('garde un parcours plat presque plat', () => {
    const points = profilePoints([100, 102, 101, 103], 100, 100)
    expect(points[0][0]).toBe(0)
    expect(points.at(-1)![0]).toBe(100)
    const heights = points.map(([, y]) => y)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(5)
    expect(profilePoints([], 100, 100)).toEqual([])
  })
})

describe('saison', () => {
  it('monte jusqu’à l’objectif principal', () => {
    const season = buildSeason([race('a', 35), race('b', 70), race('but', 140, { priority: 'primary' }), race('apres', 200)])!
    expect(season.weeks).toBe(20)
    expect(season.points.map(point => point.race.id)).toEqual(['a', 'b', 'but'])
    expect(season.points[0].x).toBeCloseTo(0.25)
    expect(season.points[2]).toMatchObject({ x: 1, goal: true })
    expect(season.points[2].y).toBeGreaterThan(season.points[1].y)
  })

  it('ne dessine rien pour une seule course', () => {
    expect(buildSeason([race('a', 35)])).toBeNull()
    expect(buildSeason([])).toBeNull()
  })
})
