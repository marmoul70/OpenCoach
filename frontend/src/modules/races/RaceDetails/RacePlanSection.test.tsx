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
  RacePlanView,
} from './RacePlanSection'

import {
  formatPlanDuration,
} from '../racePlanApi'


afterEach(cleanup)


describe('RacePlanView', () => {
  it('affiche estimation, verdict et sections', () => {
    render(
      <RacePlanView
        plan={{
          race_id: 'r1',
          km_effort: 55,
          days_until: 62,
          estimated_time_min_minutes: 355,
          estimated_time_max_minutes: 395,
          recommended_time_minutes: 395,
          required_vma_percent: 61,
          verdict: 'realistic',
          summary: 'Ce parcours se boucle en 5 h 55 à 6 h 35.',
          sections: [
            {
              title: 'Stratégie',
              items: ['Pars franchement lentement.'],
            },
          ],
        }}
      />,
    )

    expect(screen.getByText('Plan de course')).toBeTruthy()
    expect(screen.getByText('Objectif réaliste')).toBeTruthy()
    expect(screen.getByText(/Estimation 5 h 55/)).toBeTruthy()
    expect(screen.getByText('Pars franchement lentement.')).toBeTruthy()
  })

  it('formate les durées', () => {
    expect(formatPlanDuration(360)).toBe('6 h')
    expect(formatPlanDuration(395)).toBe('6 h 35')
    expect(formatPlanDuration(45)).toBe('45 min')
  })
})
