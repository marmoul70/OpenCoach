import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TrainingSession } from '../types'
import { GuidedStrengthButton } from './GuidedStrengthButton'
import { buildSteps, REST_SECONDS } from './guidedSteps'


const exercises = [
  { name: 'Fentes arrière', sets: 2, reps: '10 par jambe', how: 'Grand pas en arrière.', avoid: 'le buste qui bascule.' },
  { name: 'Gainage latéral', sets: 1, reps: '20 s par côté', how: null, avoid: null },
]
const session = {
  id: 's1', date: '2026-01-10', type: 'strength_lower_body', sportType: 'Strength', title: 'Renforcement',
  description: '', durationMinutes: 20, intensity: 'moderate', status: 'planned',
} as TrainingSession

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000 + 250) })


describe('Renforcement guidé', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('un exercice tenu d’un côté puis de l’autre fait deux étapes sans pause entre elles', () => {
    expect(buildSteps(exercises).map(step => [step.exercise, step.set, step.seconds, step.side, step.restAfter])).toEqual([
      [0, 1, null, null, true],
      [0, 2, null, null, true],
      [1, 1, 20, 1, false],
      [1, 1, 20, 2, true],
    ])
  })

  it('déroule les séries, la récupération et les chronos jusqu’à la validation', async () => {
    const onComplete = vi.fn(async () => undefined)
    render(<GuidedStrengthButton session={session} exercises={exercises} onComplete={onComplete} />)
    click('Lancer la séance guidée')
    expect(screen.getByText('Série 1 sur 2')).toBeTruthy()
    expect(screen.getByText('répétitions par jambe')).toBeTruthy()

    click('Série terminée')
    expect(screen.getByRole('timer').textContent).toBe('1:15')
    click('+ 15 s')
    wait(REST_SECONDS)
    expect(screen.getByRole('timer').textContent).toBe('0:15')
    wait(15)
    expect(screen.getByText('Série 2 sur 2')).toBeTruthy()

    click('Exercice suivant')
    expect(screen.getByText('Série 1 sur 1 · premier côté')).toBeTruthy()
    click('Démarrer le chrono')
    wait(20)
    expect(screen.getByText('Série 1 sur 1 · deuxième côté')).toBeTruthy()
    click('Démarrer le chrono')
    wait(20)
    await act(async () => { click('Marquer comme faite') })
    expect(onComplete).toHaveBeenCalledOnce()
  })

  it('reprend où elle en était, sauf si les exercices ont changé', () => {
    const view = render(<GuidedStrengthButton session={session} exercises={exercises} onComplete={vi.fn()} />)
    click('Lancer la séance guidée')
    click('Exercice suivant')
    click('Quitter la séance guidée')
    click('Reprendre la séance guidée')
    expect(screen.getByRole('heading', { name: 'Gainage latéral' })).toBeTruthy()
    click('Quitter la séance guidée')

    view.rerender(<GuidedStrengthButton session={session} exercises={exercises.slice(1)} onComplete={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Lancer la séance guidée' })).toBeTruthy()
  })

  it('une séance à venir se déroule mais ne se valide pas', () => {
    render(<GuidedStrengthButton session={{ ...session, date: '2099-01-10' }} exercises={exercises} onComplete={vi.fn()} />)
    click('Lancer la séance guidée')
    click('Exercice suivant')
    click('Terminer')
    expect(screen.queryByRole('button', { name: 'Marquer comme faite' })).toBeNull()
  })
})
