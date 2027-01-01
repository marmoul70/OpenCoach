import {
  describe,
  expect,
  it,
} from 'vitest'

import type {
  TrainingSession,
} from '../types'

import {
  dayLoad,
  formatMinutes,
  weekTotals,
} from './weekLoad'


function session(
  overrides: Partial<TrainingSession>,
): TrainingSession {
  return {
    id: overrides.id ?? 's',
    date: '2026-12-08',
    type: 'easy',
    sportType: 'run',
    title: 'Footing',
    description: '',
    durationMinutes: 45,
    intensity: 'easy',
    status: 'planned',
    ...overrides,
  }
}


describe('charge de la semaine', () => {
  it("un jour sans séance d'entraînement est un jour de repos", () => {
    const day = dayLoad('2026-12-08', [session({ type: 'rest' })], false)

    expect(day.state).toBe('rest')
    expect(day.minutes).toBe(0)
    expect(day.zone).toBeNull()
  })

  it('montre une séance en plus le jour où elle est faite', () => {
    const day = dayLoad('2026-12-13', [session({ type: 'supplementary', status: 'completed', durationMinutes: 58 })], true)

    expect(day.state).toBe('done')
    expect(day.doneMinutes).toBe(58)
  })

  it('additionne les durées et garde la zone la plus haute', () => {
    const day = dayLoad('2026-12-08', [
      session({ id: 'a', durationMinutes: 30, intensity: 'easy' }),
      session({ id: 'b', durationMinutes: 50, heartRateZone: 'Z4: 163–170 bpm', status: 'completed' }),
    ], true)

    expect(day.minutes).toBe(80)
    expect(day.doneMinutes).toBe(50)
    expect(day.zone).toBe(4)
    expect(day.state).toBe('partial')
    expect(day.isToday).toBe(true)
  })

  it('distingue séance faite et séance manquée', () => {
    expect(dayLoad('d', [session({ status: 'completed' })], false).state).toBe('done')
    expect(dayLoad('d', [session({ status: 'skipped' })], false).state).toBe('skipped')
    expect(dayLoad('d', [session({})], false).state).toBe('planned')
  })

  it('compte à part les séances en plus, mais ajoute leur durée au réalisé', () => {
    const totals = weekTotals([
      session({ id: 'a', durationMinutes: 60, status: 'completed' }),
      session({ id: 'b', durationMinutes: 40 }),
      session({ id: 'c', type: 'rest', durationMinutes: 0 }),
      session({ id: 'd', type: 'supplementary', durationMinutes: 30, status: 'completed' }),
    ])

    expect(totals).toEqual({
      sessions: 2,
      doneSessions: 1,
      extraSessions: 1,
      plannedMinutes: 100,
      doneMinutes: 90,
      extraMinutes: 30,
      plannedElevationM: 0,
    })
  })

  it('additionne le D+ prévu, sans les séances manquées', () => {
    const totals = weekTotals([
      session({ id: 'a', elevationGainM: 400 }),
      session({ id: 'b', elevationGainM: 150, status: 'completed' }),
      session({ id: 'c', elevationGainM: 200, status: 'skipped' }),
    ])

    expect(totals.plannedElevationM).toBe(550)
  })

  it('écrit les durées en heures et minutes', () => {
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(125)).toBe('2 h 05')
  })
})
