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
  SessionGuidancePanel,
} from './SessionGuidancePanel'

import type {
  SessionGuidance,
  SessionGuidanceStep,
} from './sessionGuidanceApi'


function step(
  title: string,
  description: string,
): SessionGuidanceStep {
  return {
    title,
    description,
    duration_minutes: 15,
    intensity_target: null,
    heart_rate_target: null,
    intensity_targets: [],
    repetitions: null,
    work_distance_meters: null,
    repetition_fast_seconds: null,
    repetition_slow_seconds: null,
    recovery_description: null,
  }
}


function guidance(
  overrides: Partial<SessionGuidance> = {},
): SessionGuidance {
  return {
    session_type: 'strength_core',
    objective: 'Renforcer le tronc.',
    coach_rationale: 'Un tronc solide stabilise la foulée.',
    terrain_recommendation: 'Tapis de sol.',
    preparation: [],
    warmup: [],
    main_set: [
      step('Gainage', 'Exercices :\n1) Gainage ventral 3 × 30 s'),
    ],
    cooldown: [],
    execution_advice: [],
    warnings: [],
    analysis_targets: [],
    ...overrides,
  }
}


afterEach(cleanup)


describe('SessionGuidancePanel', () => {
  it('masque les étapes vides et renumérote', () => {
    render(<SessionGuidancePanel guidance={guidance()} />)

    expect(screen.queryByText('Échauffement')).toBeNull()
    expect(screen.queryByText('Retour au calme')).toBeNull()
    expect(screen.queryByText('Aucune consigne spécifique.')).toBeNull()
    expect(screen.getByText('Cœur de séance')).toBeTruthy()
    expect(screen.getByText('1')).toBeTruthy()
  })

  it('affiche les trois étapes quand elles sont prescrites', () => {
    render(
      <SessionGuidancePanel
        guidance={guidance({
          warmup: [step('Mobilité dynamique', 'Chevilles et hanches.')],
          cooldown: [step('Étirements', 'Étirements doux.')],
        })}
      />,
    )

    expect(screen.getByText('Échauffement')).toBeTruthy()
    expect(screen.getByText('Retour au calme')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('détaille répétitions, repos et temps d’effort', () => {
    render(
      <SessionGuidancePanel
        guidance={guidance({
          main_set: [{
            ...step('Bloc seuil', 'Travail soutenu.'),
            intervals: [{ work: '3 × 8 min', recovery: '2 min en trottinant' }],
            work_total: '24 min',
          }],
        })}
      />,
    )
    expect(screen.getByText('3 × 8 min')).toBeTruthy()
    expect(screen.getByText('repos 2 min en trottinant')).toBeTruthy()
    expect(screen.getByText(/24 min d’effort au total/)).toBeTruthy()
  })
})
