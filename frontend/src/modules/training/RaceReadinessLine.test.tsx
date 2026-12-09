import {
  cleanup,
  render,
  screen,
} from '@testing-library/react'
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest'

import {
  RaceReadinessLine,
} from './RaceReadinessLine'

import type {
  CoachTrajectoryWeek,
} from './trajectoryApi'


function week(
  overrides: Partial<CoachTrajectoryWeek> = {},
): CoachTrajectoryWeek {
  return {
    weekStart: '2027-01-04',
    weekEnd: '2027-01-10',
    mode: 'maintenance',
    phase: 'base',
    weekType: 'loading',
    phaseWeekIndex: 1,
    targetLoad: 300,
    loadMin: 250,
    loadMax: 350,
    focusRaceName: 'La trace des maquisards',
    focusRaceDate: '2027-02-06',
    focusRacePrimary: false,
    raceWeek: false,
    longRunRehearsal: false,
    weekendShock: false,
    longRunTargetMinutes: 200,
    longRunElevationGainM: 500,
    ...overrides,
  }
}


afterEach(cleanup)


describe('RaceReadinessLine', () => {
  it('affiche la course préparée et la sortie longue visée', () => {
    render(
      <RaceReadinessLine
        week={week()}
        races={[
          {
            name: 'La trace des maquisards',
            date: '2027-02-06',
            priority: 'training',
          },
          {
            name: 'VVX',
            date: '2027-05-07',
            priority: 'primary',
          },
        ]}
      />,
    )

    expect(screen.getByText(/Course de préparation : La trace des maquisards/)).toBeTruthy()
    expect(screen.getByText('Sortie longue visée : 3 h 20 · D+ 500 m')).toBeTruthy()
    expect(screen.getByText(/Ensuite : VVX/)).toBeTruthy()
  })

  it('signale la semaine de course', () => {
    render(
      <RaceReadinessLine
        week={week({
          raceWeek: true,
          longRunTargetMinutes: undefined,
        })}
        races={[]}
      />,
    )

    expect(screen.getByText(/Semaine de course/)).toBeTruthy()
  })

  it('ne rend rien sans course à préparer', () => {
    const { container } = render(
      <RaceReadinessLine
        week={week({
          focusRaceName: undefined,
        })}
        races={[]}
      />,
    )

    expect(container.textContent).toBe('')
  })
})
