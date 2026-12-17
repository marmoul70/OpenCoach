import { describe, expect, it } from 'vitest'

import type { MobilityWeek } from '../../mobility/mobilityApi'
import type { TrainingWeekDay } from '../trainingWeekCalendar'
import type { CoachTrajectory, CoachTrajectoryWeek } from '../trajectoryApi'
import type { TrainingSession } from '../types'

import { mainSession, sessionState, splitDays } from './weekDays'
import { phaseGroups, raceRoad } from './raceRoadWeeks'
import { profileLabels, profileSegments, profileTimes, workSummary } from './sessionShape'

function session(overrides: Partial<TrainingSession> = {}): TrainingSession {
  return {
    id: 's', date: '2027-01-07', type: 'threshold', sportType: 'Run', title: 'Seuil', description: '',
    durationMinutes: 55, intensity: 'hard', heartRateZone: 'Z4: 160–168 bpm', status: 'planned', ...overrides,
  }
}

const heartRate = (label: string) => ({ targets: [{ reference: 'heart_rate', label }] })

function intervals(work: object): TrainingSession {
  return session({
    prescription: {
      blocks: [
        { phase: 'warmup', duration_minutes: 20, intensity: heartRate('Z2') },
        {
          phase: 'main',
          duration_minutes: 23,
          intensity: { targets: [{ reference: 'heart_rate', label: 'Z4' }, { reference: 'vma_percent', pace_fastest_seconds_per_km: 279, pace_slowest_seconds_per_km: 289 }] },
        },
        { phase: 'cooldown', duration_minutes: 12, intensity: heartRate('Z2') },
      ],
      work_structure: { intervals: [work] },
    },
  })
}

describe('profil d’une séance', () => {
  it('détaille répétitions et récupérations, sans repos après la dernière', () => {
    const seuil = intervals({ repetitions: 4, work_duration: 5, work_unit: 'minutes', recovery_duration: 60, recovery_unit: 'seconds' })
    expect(profileSegments(seuil).map(item => `${item.zone}:${item.minutes}`)).toEqual(['2:20', '4:5', '1:1', '4:5', '1:1', '4:5', '1:1', '4:5', '2:12'])
    expect(workSummary(seuil)).toBe('4 × 5 min à 4:39–4:49 /km')
    expect(profileLabels(seuil)).toEqual(['Échauffement 20 min', 'Travail 23 min', 'Calme 12 min'])
  })

  it('estime la durée d’une répétition en distance', () => {
    const work = profileSegments(intervals({ repetitions: 2, work_distance_meters: 1000, recovery_duration: 90, recovery_unit: 'seconds' }))[1]
    expect(work.minutes).toBeCloseTo(4.73, 1)
  })

  it('dessine la fin progressive et les blocs d’une sortie longue', () => {
    const longRun = (description: string) => session({
      type: 'long_endurance', durationMinutes: 140,
      prescription: {
        blocks: [
          { phase: 'warmup', duration_minutes: 20, intensity: heartRate('Z2') },
          { phase: 'main', duration_minutes: 105, description, intensity: heartRate('Z2') },
          { phase: 'cooldown', duration_minutes: 15, intensity: heartRate('Z2') },
        ],
      },
    })
    const shape = (description: string) => profileSegments(longRun(description)).map(item => `${item.raised ? '+' : ''}${item.minutes}`)
    expect(shape('Facile. Fin progressive : 20 dernières min en endurance active.')).toEqual(['20', '85', '+20', '15'])
    expect(shape('2 × 20 min au seuil 1 (SV1) sur terrain roulant, récup 5 min en trottinant, après 30 min faciles.')).toEqual(['20', '30', '+20', '5', '+20', '30', '15'])
    expect(shape('Allure régulière et facile.')).toEqual(['20', '105', '15'])
    // Arrivée trop proche de la fin du travail : son temps n'est pas écrit.
    expect(profileTimes(longRun('Facile.')).map(time => time.text)).toEqual(['0:00', '0:20', '2:20'])
  })

  it('garde un seul bloc sans détail prescrit', () => {
    expect(profileSegments(session())).toEqual([{ zone: 4, minutes: 55 }])
    expect(workSummary(session())).toBeNull()
    expect(profileLabels(session())).toEqual([])
  })
})

function day(date: string, sessions: TrainingSession[] = [], isToday = false): TrainingWeekDay {
  return { label: '', date, sessions, isToday }
}

describe('découpage de la semaine', () => {
  const week = [
    day('2027-01-04', [session({ id: 'a', status: 'skipped' })]),
    day('2027-01-05', [session({ id: 'r', type: 'rest' })]),
    day('2027-01-06'),
    day('2027-01-07', [], true),
    day('2027-01-08'),
  ]

  it('ne liste un repos passé que si une souplesse y a été faite', () => {
    const mobility = { done: [{ date: '2027-01-06', routine: 'legs' }] } as unknown as MobilityWeek
    expect(splitDays(week, null).earlier.map(item => item.date)).toEqual(['2027-01-04'])
    expect(splitDays(week, mobility).earlier.map(item => item.date)).toEqual(['2027-01-04', '2027-01-06'])
    expect(splitDays(week, null).upcoming.map(item => item.date)).toEqual(['2027-01-08'])
  })

  it('montre tous les jours d’une autre semaine', () => {
    const other = week.map(item => ({ ...item, isToday: false }))
    expect(splitDays(other, null)).toEqual({ today: null, upcoming: other, earlier: [] })
  })

  it('met en avant la séance qui reste à faire', () => {
    expect(mainSession([session({ id: 'a', status: 'completed' }), session({ id: 'b' })])?.id).toBe('b')
    expect(mainSession([])).toBeNull()
  })

  it('distingue une séance manquée d’une séance annulée', () => {
    expect(sessionState(session({ status: 'skipped' }), true)).toBe('missed')
    expect(sessionState(session({ status: 'skipped' }), false)).toBe('cancelled')
  })
})

describe('chemin jusqu’à la course', () => {
  const week = (weekStart: string, overrides: Partial<CoachTrajectoryWeek> = {}) => ({
    weekStart, weekEnd: weekStart, mode: 'race_preparation', phase: 'build', weekType: 'loading', phaseWeekIndex: 1,
    targetLoad: 200, loadMin: 0, loadMax: 0, focusRacePrimary: false, raceWeek: false, longRunRehearsal: false, weekendShock: false, ...overrides,
  }) as CoachTrajectoryWeek
  const trajectory: CoachTrajectory = {
    targetRaceName: 'Grande course', targetRaceDate: '2027-05-01', preparationStartDate: '2027-01-04',
    weeks: [
      week('2027-01-04', { longRunTargetMinutes: 110, longRunElevationGainM: 300 }),
      week('2027-01-11', { weekType: 'recovery', targetLoad: 100 }),
      week('2027-01-18', { phase: 'taper', weekType: 'taper', raceWeek: true, targetLoad: 80 }),
      week('2027-01-25'),
    ],
    races: [
      { name: 'Grande course', date: '2027-05-01', priority: 'primary' },
      { name: 'Trail des Crêtes', date: '2027-01-24', priority: 'training' },
    ],
  }

  it('s’arrête à la prochaine course et annonce les suivantes', () => {
    const road = raceRoad(trajectory, new Date(2027, 0, 7))
    expect(road?.race.name).toBe('Trail des Crêtes')
    expect(road?.daysLeft).toBe(17)
    expect(road?.weeks.map(item => [item.label, item.load])).toEqual([['Travail', 1], ['Semaine allégée', 0.5], ['Semaine de course', 0.4]])
    expect(road?.weeks[0].detail).toBe('sortie longue 1\u00a0h\u00a050, D+\u00a0300\u00a0m')
    expect(road?.next.map(race => race.name)).toEqual(['Grande course'])
    expect(phaseGroups(road?.weeks ?? []).map(group => [group.label, group.weeks.length])).toEqual([['Développement', 2], ['Affûtage', 1]])
  })

  it('reste vide sans trajectoire', () => {
    expect(raceRoad(null)).toBeNull()
  })
})
