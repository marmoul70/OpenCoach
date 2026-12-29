import { describe, expect, it } from 'vitest'

import type { Climb, ClimbTarget } from './climbApi'
import { climbFigures, climbSource, climbTitle, distanceText, estimateText, fitsTarget, gradeColor, minutesText, profileOf, zoneLabel } from './climbRules'

const climb: Climb = {
  points: [[45, 5, 300], [45.0045, 5, 340]],
  length_m: 500,
  gain_m: 40,
  avg_grade: 8,
  max_grade: 11.5,
  runs: 3,
  name: null,
  distance_m: 1234,
}

const target: ClimbTarget = {
  session_id: 's1',
  date: '2026-12-29',
  title: 'Seuil en montée',
  downhill: false,
  low: 6,
  high: 14,
  min_length_m: 800,
  repetitions: 2,
  to_do: true,
  estimate: { meters: 1000, speed_kmh: 7.5, grade: 9.2, work_seconds: 480, return_seconds: 411, recovery_seconds: 180, note: '' },
}

describe('climbRules', () => {
  it('écrit distances et durées comme on les dit', () => {
    expect(distanceText(450)).toBe('450 m')
    expect(distanceText(1250)).toBe('1,3 km')
    expect(minutesText(411)).toBe('6 min 51')
    expect(minutesText(180)).toBe('3 min')
  })

  it('nomme une montée sans nom et dit d’où elle vient', () => {
    expect(climbTitle(climb, false)).toBe('Montée de 500 m')
    expect(climbTitle({ ...climb, name: 'Rue A' }, false)).toBe('Rue A')
    expect(climbFigures(climb, true)).toBe('500 m · −8,0 % · D− 40 m')
    expect(climbSource(climb)).toBe('Courue 3 fois')
    expect(climbSource({ ...climb, runs: 0 })).toBe('Carte en ligne · jamais courue')
  })

  it('compare la montée à la longueur visée', () => {
    expect(fitsTarget({ ...climb, length_m: 950 }, target)).toBe('Assez longue pour une répétition entière')
    expect(fitsTarget(climb, target)).toContain('50 % de la longueur visée')
    expect(fitsTarget(climb, null)).toBeNull()
    expect(estimateText(target)).toBe('Environ 1,0 km par répétition (8 min à environ 7,5 km/h sur 9 %).')
  })

  it('jamais de vert, plus chaud quand ça monte fort', () => {
    expect(gradeColor(4)).not.toBe(gradeColor(12))
    expect(gradeColor(-12)).toBe(gradeColor(12))
    expect(zoneLabel(6, 10)).toBe('Côte · 6 à 10 %')
    expect(zoneLabel(6, 14)).toBe('6 à 14 %')
  })

  it('profil en distance cumulée', () => {
    const profile = profileOf(climb)
    expect(profile[0].distance).toBe(0)
    expect(Math.round(profile[1].distance)).toBe(500)
  })
})
