import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SeriesBlocks } from './SeriesBlocks'
import { isNonCardioSession, seriesOf } from './zones'

const STRENGTH = 'Exercices : 1) Soulevé de terre unipodal 3 × 8 par jambe; 2) Step-up chargé 3 × 8 par jambe; 3) Mollets lestés 4 × 12; 4) Squats sautés 3 × 6; 5) Nordic hamstring (ischios) 3 × 5. Récupération 60 à 90 s.'

describe('séances sans cardio', () => {
  it('reconnaît renfo, muscu, proprio, souplesse et yoga, pas la course', () => {
    expect(isNonCardioSession({ type: 'strength_lower_body', sportType: 'Strength' })).toBe(true)
    expect(isNonCardioSession({ type: 'supplementary', sportType: 'Yoga' })).toBe(true)
    expect(isNonCardioSession({ type: 'supplementary', sportType: 'Entraînement hybride' })).toBe(true)
    expect(isNonCardioSession({ type: 'mobility', sportType: '' })).toBe(true)
    expect(isNonCardioSession({ type: 'aerobic_easy', sportType: 'Run' })).toBe(false)
    expect(isNonCardioSession({ type: 'supplementary', sportType: 'Vélo' })).toBe(false)
  })

  it('compte les séries de chaque exercice dans la consigne', () => {
    expect(seriesOf({ description: '', prescription: { work_structure: { description: STRENGTH } } })).toEqual([3, 3, 4, 3, 3])
    expect(seriesOf({ description: 'Yoga 26 min' })).toEqual([])
  })

  it('dessine une case par série, une barre sans exercices', () => {
    const { container, rerender } = render(<SeriesBlocks session={{ description: STRENGTH, status: 'planned' }} size={10} />)
    expect(container.querySelectorAll('[data-series]')).toHaveLength(16)
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('16 séries, 5 exercices')
    rerender(<SeriesBlocks session={{ description: 'Yoga', status: 'completed' }} size={10} />)
    expect(container.querySelectorAll('[data-series]')).toHaveLength(0)
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Séance sans cardio')
  })
})
