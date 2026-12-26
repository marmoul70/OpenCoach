import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ExercisePeekButton } from './ExercisePeek'

const catalog = {
  exercises: [{
    name: 'Pont fessier', pattern: 'glute', muscles: { fessiers: 1 }, primary: ['fessiers'], level: 1, equipment: [], easier: null, harder: null,
    dose: 'reps', unilateral: false, impact: false, joints: [], tags: [], how: 'Pousse dans les talons.', avoid: '', breath: 'Souffle en montant.',
  }],
  labels: { patterns: { glute: 'Pont et fessiers' }, muscles: { fessiers: 'Fessiers' }, equipment: {}, levels: { 1: 'Débutant' }, joints: {}, tags: {} },
}

describe('ExercisePeekButton', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('ouvre la fiche de l’exercice dans un panneau', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const body = url.includes('/coach/exercises') ? catalog : url.includes('preferences') ? { preferences: {} } : { equipment: [] }
      return new Response(JSON.stringify(body), { status: 200 })
    }))
    render(<ExercisePeekButton name="Pont fessier" />)
    fireEvent.click(screen.getByRole('button', { name: 'Voir l’exercice : Pont fessier' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(await screen.findByText(/Pousse dans les talons/)).toBeTruthy()
  })
})
