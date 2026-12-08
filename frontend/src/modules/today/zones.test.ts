import { describe, expect, it } from 'vitest'

import type { TrainingSession } from '../training/types'

import { parseZoneLabel, sessionZone, sessionZoneSegments } from './zones'

const base: TrainingSession = {
  id: 's1',
  date: '2026-12-08',
  type: 'easy',
  sportType: 'run',
  title: 'Endurance',
  description: '',
  durationMinutes: 50,
  intensity: 'easy',
  status: 'planned',
}

describe('zones', () => {
  it('lit les libellés de zone', () => {
    expect(parseZoneLabel('Z2: 145–153 bpm')).toBe(2)
    expect(parseZoneLabel('Z4-Z5')).toBe(5)
    expect(parseZoneLabel('Allure facile')).toBeNull()
  })

  it('déduit la zone de l’intensité à défaut de FC', () => {
    expect(sessionZone({ intensity: 'hard' })).toBe(4)
    expect(sessionZone({ intensity: 'easy', heartRateZone: 'Z3' })).toBe(3)
  })

  it('découpe la séance selon les blocs prescrits', () => {
    const session: TrainingSession = {
      ...base,
      prescription: {
        blocks: [
          { duration_minutes: 15, phase: 'warmup' },
          { duration_minutes: 24, phase: 'main', intensity: { targets: [{ reference: 'heart_rate', label: 'Z4' }] } },
          { duration_minutes: 10, phase: 'cooldown' },
        ],
      },
    }

    expect(sessionZoneSegments(session)).toEqual([
      { zone: 1, minutes: 15 },
      { zone: 4, minutes: 24 },
      { zone: 1, minutes: 10 },
    ])
  })

  it('garde un seul segment sans prescription', () => {
    expect(sessionZoneSegments(base)).toEqual([{ zone: 2, minutes: 50 }])
  })
})
