import { describe, expect, it } from 'vitest'

import type { PreparationWeek } from '../races/RaceDetails/racePreparation'
import { currentLongRun, phaseSegments } from './racePhases'

function week(phase: string, state: PreparationWeek['state'], longRun?: number): PreparationWeek {
  return { state, milestones: [], week: { phase, longRunTargetMinutes: longRun } } as unknown as PreparationWeek
}

describe('phases de la préparation', () => {
  it('regroupe les semaines et rattache la récupération à la phase d’avant', () => {
    const segments = phaseSegments([
      week('base', 'past'), week('base', 'current', 100), week('recovery', 'future'),
      week('build', 'future', 120), week('build', 'future'), week('taper', 'future'),
    ])
    expect(segments.map(item => [item.label, item.weeks, item.current])).toEqual([
      ['Base', 3, true], ['Développement', 2, false], ['Affûtage', 1, false],
    ])
  })

  it('garde seulement le dernier affûtage', () => {
    const segments = phaseSegments([
      week('build', 'current'), week('specific', 'future'), week('taper', 'future'),
      week('specific', 'future'), week('taper', 'future'), week('specific', 'future'), week('taper', 'future'),
    ])
    expect(segments.map(item => [item.label, item.weeks])).toEqual([
      ['Développement', 1], ['Spécifique', 5], ['Affûtage', 1],
    ])
  })

  it('donne la sortie longue de la semaine en cours', () => {
    expect(currentLongRun([week('base', 'past', 80), week('base', 'current', 100)])).toBe(100)
  })
})
