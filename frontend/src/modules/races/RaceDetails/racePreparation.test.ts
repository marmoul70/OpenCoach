import { describe, expect, it } from 'vitest'

import type { CoachTrajectory, CoachTrajectoryWeek } from '../../training/trajectoryApi'
import { nextMilestone, preparationBars, preparationWeeks } from './racePreparation'

function week(weekStart: string, extra: Partial<CoachTrajectoryWeek> = {}): CoachTrajectoryWeek {
  return {
    weekStart, weekEnd: weekStart, mode: 'race' as CoachTrajectoryWeek['mode'], phase: 'specific', weekType: 'loading',
    phaseWeekIndex: 1, targetLoad: 0, loadMin: 0, loadMax: 0,
    focusRaceName: 'Grand Trail', focusRaceDate: '2027-05-07', focusRacePrimary: true, raceWeek: false,
    longRunRehearsal: false, weekendShock: false, ...extra,
  }
}

const trajectory = {
  targetRaceName: 'Grand Trail', targetRaceDate: '2027-05-07', preparationStartDate: '2027-01-04', races: [],
  weeks: [
    week('2027-03-22', { focusRaceName: 'Lac', focusRaceDate: '2027-04-04' }),
    week('2027-03-29', { weekendShock: true }),
    week('2027-04-05'),
    week('2027-04-12', { longRunRehearsal: true }),
    week('2027-04-26', { phase: 'taper', weekType: 'taper' }),
    week('2027-05-03', { phase: 'taper', weekType: 'taper', raceWeek: true }),
  ],
} as CoachTrajectory

describe('preparationWeeks', () => {
  it('garde les semaines de la course et nomme les étapes', () => {
    const weeks = preparationWeeks(trajectory, { name: 'Grand Trail', date: '2027-05-07' }, new Date(2027, 3, 7))
    expect(weeks.map(item => item.week.weekStart)).toEqual(['2027-03-29', '2027-04-05', '2027-04-12', '2027-04-26', '2027-05-03'])
    expect(weeks.map(item => item.state)).toEqual(['past', 'current', 'future', 'future', 'future'])
    expect(weeks[0].milestones).toEqual(['Week-end choc'])
    expect(weeks[3].milestones).toEqual(['Début de l’affûtage'])
    expect(weeks[4].milestones).toEqual(['Semaine de course'])
    expect(nextMilestone(weeks)?.milestones).toEqual(['Répétition générale'])
  })

  it('ne renvoie rien sans trajectoire ou pour une autre course', () => {
    expect(preparationWeeks(null, { name: 'Grand Trail', date: '2027-05-07' })).toEqual([])
    expect(preparationWeeks(trajectory, { name: 'Autre', date: '2027-06-01' })).toEqual([])
  })

  it('dessine la sortie longue, avec deux durées écrites et un drapeau', () => {
    const long = { ...trajectory, weeks: trajectory.weeks.map((item, index) => ({ ...item, longRunTargetMinutes: [60, 100, 110, 175, 90, 90][index] })) }
    const bars = preparationBars(preparationWeeks(long, { name: 'Grand Trail', date: '2027-05-07' }, new Date(2027, 2, 30)))
    expect(bars.map(bar => bar.value)).toEqual(['1 h 40', '', '2 h 55', '', ''])
    expect(bars.map(bar => bar.label)).toEqual(['29/3', '5/4', '12', '26', '3/5'])
    expect(bars[2].share).toBe(1)
    expect(bars.map(bar => bar.race)).toEqual([false, false, false, false, true])
  })
})
