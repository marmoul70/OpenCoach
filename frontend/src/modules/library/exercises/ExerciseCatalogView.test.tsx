import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { CatalogExercise } from './exerciseCatalogApi'
import { filterExercises, progressionChain } from './exerciseFilters'

function exercise(name: string, extra: Partial<CatalogExercise> = {}): CatalogExercise {
  return {
    name, pattern: 'push', muscles: { pecs: 1, triceps: 0.6 }, primary: ['pecs'], level: 1, equipment: [],
    unilateral: false, impact: false, joints: [], easier: null, harder: null, dose: 'reps', tags: [],
    how: 'Corps gainé.', avoid: 'le dos creusé.', breath: 'Souffle en poussant.', ...extra,
  }
}

const EXERCISES = [
  exercise('Pompes (sur les genoux si besoin)', { harder: 'Pompes' }),
  exercise('Pompes', { level: 2, easier: 'Pompes (sur les genoux si besoin)' }),
  exercise('Squat gobelet', { pattern: 'squat', muscles: { quadriceps: 1, fessiers: 0.8 }, primary: ['quadriceps'], level: 2, equipment: ['dumbbell', 'kettlebell'], joints: ['knee'] }),
]
const LABELS = {
  patterns: { push: 'Poussée', squat: 'Squat' },
  muscles: { pecs: 'Pectoraux', triceps: 'Triceps', quadriceps: 'Quadriceps', fessiers: 'Fessiers' },
  equipment: { dumbbell: 'Haltères', kettlebell: 'Kettlebell', gym: 'Salle de sport' },
  joints: { knee: 'Genou' },
  tags: {},
  levels: { 1: 'Débutant', 2: 'Intermédiaire', 3: 'Confirmé' },
}
const saveStrengthEquipment = vi.fn(async (equipment: string[]) => equipment)

vi.mock('./exerciseCatalogApi', () => ({
  fetchExerciseCatalog: vi.fn(async () => ({ exercises: EXERCISES, labels: LABELS })),
  fetchStrengthEquipment: vi.fn(async () => []),
  saveStrengthEquipment: (equipment: string[]) => saveStrengthEquipment(equipment),
}))

import { ExerciseCatalogView } from './ExerciseCatalogView'

describe('filtres du catalogue', () => {
  it('filtre par muscle, matériel, niveau et texte sans accents', () => {
    expect(filterExercises(EXERCISES, { query: '', muscle: 'quadriceps', equipment: '', level: 0 }, []).map(item => item.name)).toEqual(['Squat gobelet'])
    expect(filterExercises(EXERCISES, { query: '', muscle: '', equipment: 'mine', level: 0 }, []).length).toBe(2)
    expect(filterExercises(EXERCISES, { query: '', muscle: '', equipment: 'mine', level: 0 }, ['gym']).length).toBe(3)
    expect(filterExercises(EXERCISES, { query: '', muscle: '', equipment: '', level: 1 }, []).length).toBe(1)
    expect(filterExercises(EXERCISES, { query: 'pectoraux', muscle: '', equipment: '', level: 0 }, [], LABELS.muscles).length).toBe(2)
  })

  it('range les versions de la plus facile à la plus dure', () => {
    const byName = new Map(EXERCISES.map(item => [item.name, item]))
    expect(progressionChain(EXERCISES[1], byName).map(item => item.name)).toEqual(['Pompes (sur les genoux si besoin)', 'Pompes'])
  })
})

describe('ExerciseCatalogView', () => {
  afterEach(cleanup)

  it('ouvre la fiche, passe à la version plus dure et enregistre le matériel', async () => {
    render(<ExerciseCatalogView preferences={{}} onPreference={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: /^Pompes \(sur les genoux si besoin\), niveau/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Pompes (sur les genoux si besoin)' })
    expect(within(sheet).getByText('Pectoraux')).toBeTruthy()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pompes' }))
    expect(await screen.findByRole('dialog', { name: 'Pompes' })).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /Fermer/ })[0])

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))
    const panel = await screen.findByRole('dialog', { name: 'Ton matériel' })
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Haltères' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Enregistrer' }))
    expect(saveStrengthEquipment).toHaveBeenCalledWith(['dumbbell'])
    expect(await screen.findByText('Haltères')).toBeTruthy()
  })
})
