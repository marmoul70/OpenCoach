import { describe, expect, it } from 'vitest'

import type { CoachTrajectory, CoachTrajectoryWeek } from '../trajectoryApi'
import { seasonPlan } from './seasonPlan'

function week(weekStart: string, patch: Partial<CoachTrajectoryWeek> = {}): CoachTrajectoryWeek {
  return {
    weekStart, weekEnd: weekStart, mode: 'race_preparation', phase: 'base', weekType: 'loading', phaseWeekIndex: 1,
    targetLoad: 300, loadMin: 250, loadMax: 350, focusRacePrimary: true, raceWeek: false, longRunRehearsal: false,
    weekendShock: false, targetMinutes: 240, ...patch,
  }
}

const TRAJECTORY: CoachTrajectory = {
  targetRaceName: 'Course A',
  targetRaceDate: '2027-01-24',
  preparationStartDate: '2026-12-07',
  weeks: [
    week('2026-12-21', { longRunTargetMinutes: 100 }),
    week('2026-12-28', { phase: 'build', targetMinutes: 300, longRunTargetMinutes: 120 }),
    week('2027-01-04', { phase: 'build', weekType: 'recovery', targetMinutes: 180 }),
    week('2027-01-11', { phase: 'specific', targetMinutes: 320 }),
    week('2027-01-18', { phase: 'taper', weekType: 'taper', raceWeek: true, targetMinutes: 150 }),
  ],
  races: [
    { name: 'Course B', date: '2027-01-09', priority: 'training' },
    { name: 'Course A', date: '2027-01-24', priority: 'primary' },
  ],
}

describe('ta saison', () => {
  const plan = seasonPlan(TRAJECTORY, { '2026-12-07': 200, '2026-12-14': 230, '2026-12-21': 90 }, new Date(2026, 11, 25))!

  it('réunit semaines passées (courues) et à venir (prévues)', () => {
    expect(plan.weeks.map(item => item.state)).toEqual(['past', 'past', 'current', 'future', 'future', 'future', 'future'])
    expect(plan.weekNumber).toBe(3)
    expect(plan.totalWeeks).toBe(7)
    expect(plan.doneMinutes).toBe(520)
    expect(plan.plannedMinutes).toBe(1100)
    expect(plan.longestRunMinutes).toBe(120)
    expect(plan.daysLeft).toBe(30)
  })

  it('range les semaines en blocs et place les courses', () => {
    expect(plan.blocks.map(block => [block.label, block.weeks])).toEqual([['Base', 1], ['Développement', 2], ['Spécifique', 1], ['Affûtage', 1]])
    expect(plan.weeks.find(item => item.weekStart === '2027-01-04')?.races.map(race => race.name)).toEqual(['Course B'])
    expect(plan.weeks.find(item => item.weekStart === '2027-01-04')?.light).toBe(true)
    expect(plan.blocks[1].races).toEqual(['Course B'])
  })

  it('rien sans trajectoire', () => {
    expect(seasonPlan(null, {}, new Date(2026, 11, 25))).toBeNull()
  })
})
