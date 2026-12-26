import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TrainingSession } from '../types'
import { GuidedStrength } from './GuidedStrength'
import { GuidedStrengthButton } from './GuidedStrengthButton'
import { buildSteps, completeStep, doneSetsByExercise, ROUND_REST_SECONDS, seriesCount, TRANSITION_SECONDS, START, type GuidedState } from './guidedSteps'
import { mainMuscles, musclesFor, workedMuscles } from './muscleMap'
import { buildSummary } from './summaryImage'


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

  it('se déroule en circuit : chaque exercice une fois, transition, puis pause entre deux tours', async () => {
    const onComplete = vi.fn(async () => undefined)
    render(<GuidedStrengthButton session={session} exercises={exercises} onComplete={onComplete} />)
    click('Lancer la séance guidée')
    expect(screen.getByText('Tour 1 sur 2 · exercice 1 sur 2')).toBeTruthy()
    expect(screen.getByText('répétitions par jambe')).toBeTruthy()

    // Tour 1 : fentes, transition, gainage (un côté puis l'autre, sans pause entre les deux).
    click('Fait, exercice suivant')
    expect(screen.getByText('Transition')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('0:15')
    click('+ 15 s')
    wait(TRANSITION_SECONDS)
    expect(screen.getByRole('timer').textContent).toBe('0:15')
    wait(15)
    expect(screen.getByText('Tour 1 sur 2 · premier côté')).toBeTruthy()
    click('Démarrer le chrono')
    wait(20)
    expect(screen.getByText('Tour 1 sur 2 · deuxième côté')).toBeTruthy()
    click('Démarrer le chrono')
    wait(20)

    // Fin du tour : la pause entre les tours, plus longue.
    expect(screen.getByText('Pause entre les tours')).toBeTruthy()
    expect(screen.getByText('Pause · tour 1 sur 2 terminé')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('1:30')
    wait(ROUND_REST_SECONDS)
    expect(screen.getByText('Tour 2 sur 2 · exercice 1 sur 2')).toBeTruthy()

    // Le gainage n'a qu'une série : le tour 2 n'a que les fentes.
    click('Fait, séance terminée')
    expect(screen.getByText('3/3')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Partager l’image' })).toBeTruthy()
    await act(async () => { click('Marquer comme faite') })
    expect(onComplete).toHaveBeenCalledOnce()
  })

  it('reprend où elle en était, sauf si les exercices ont changé', () => {
    const view = render(<GuidedStrengthButton session={session} exercises={exercises} onComplete={vi.fn()} />)
    click('Lancer la séance guidée')
    click('Passer l’exercice')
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
    // Circuit : passer va à l'exercice suivant du tour, puis au tour suivant.
    click('Passer l’exercice')
    expect(screen.getByText('Tour 1 sur 2 · premier côté')).toBeTruthy()
    click('Passer l’exercice')
    expect(screen.getByText('Tour 2 sur 2 · exercice 1 sur 2')).toBeTruthy()
    click('Terminer')
    expect(screen.queryByRole('button', { name: 'Marquer comme faite' })).toBeNull()
    // Exercice passé : compté comme tel dans le résumé.
    expect(screen.getByText('0/3')).toBeTruthy()
    expect(screen.getAllByText('Passé')).toHaveLength(2)
  })
  it('résumé : séries faites par exercice, durée réelle', () => {
    const steps = buildSteps(exercises)
    expect(seriesCount(steps)).toBe(3)
    let state: GuidedState = { ...START, startedAt: 0 }
    state = completeStep(state, steps, 60_000)
    // Un côté seulement : la série de gainage n'est pas encore faite.
    state = { ...state, index: 2, phase: 'work' as const }
    state = completeStep(state, steps, 120_000)
    expect(doneSetsByExercise(state, steps, 2)).toEqual([1, 0])
    state = completeStep({ ...state, index: 3 }, steps, 12 * 60_000)
    const summary = buildSummary('Renforcement', exercises, steps, state)
    expect(summary.minutes).toBe(12)
    expect(summary.seriesDone).toBe(2)
    expect(summary.lines.map(line => line.detail)).toEqual(['1 série sur 2 · 10 par jambe', '1 × 20 s par côté'])
  })

  it('carte des muscles : séries faites pondérées, muscles principaux', () => {
    expect(Object.keys(musclesFor('Gainage dynamique (planche-pompe)'))).toContain('abdos')
    expect(musclesFor('Pompes serrées').triceps).toBe(1)
    expect(musclesFor('Exercice inconnu')).toEqual({})
    const worked = workedMuscles([{ name: 'Pompes', sets: 3 }, { name: 'Curl biceps haltères', sets: 3 }, { name: 'Squat gobelet', sets: 0 }])
    expect(worked.pecs).toBe(1)
    expect(worked.quadriceps).toBeUndefined()
    expect(mainMuscles(worked).slice(0, 3)).toEqual(['pecs', 'biceps', 'triceps'])
  })

  it('séance faite : muscles travaillés et image à partager sur sa page', () => {
    render(<GuidedStrengthButton session={{ ...session, status: 'completed' }} exercises={exercises} onComplete={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /séance guidée/ })).toBeNull()
    expect(screen.getByRole('img', { name: 'Muscles travaillés, de face et de dos' })).toBeTruthy()
    expect(screen.getByText('D’après toutes les séries prévues.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Partager l’image' })).toBeTruthy()
  })

  it('l’échauffement s’enchaîne avant la première série, et peut se passer', () => {
    const warmup = [
      { name: 'Montées de genoux', sets: 1, reps: '30 s', how: 'Sur place.', avoid: null },
      { name: 'Squat au poids du corps', sets: 1, reps: '10', how: null, avoid: null },
    ]
    render(<GuidedStrengthButton session={session} exercises={exercises} warmup={warmup} onComplete={vi.fn()} />)
    click('Lancer la séance guidée')
    expect(screen.getByText('Échauffement · exercice 1 sur 2')).toBeTruthy()
    click('Démarrer le chrono')
    wait(30)
    // 10 s pour passer à l'exercice suivant.
    expect(screen.getByText('Enchaîne')).toBeTruthy()
    wait(10)
    expect(screen.getByText('Échauffement · exercice 2 sur 2')).toBeTruthy()
    click('C’est fait')
    expect(screen.getByText('Tour 1 sur 2 · exercice 1 sur 2')).toBeTruthy()
    cleanup()

    // Une séance reprise ne refait pas l'échauffement ; sinon on peut le passer.
    window.localStorage.clear()
    render(<GuidedStrengthButton session={session} exercises={exercises} warmup={warmup} onComplete={vi.fn()} />)
    click('Lancer la séance guidée')
    click('Passer l’échauffement')
    expect(screen.getByText('Tour 1 sur 2 · exercice 1 sur 2')).toBeTruthy()
  })

  it('circuit HIIT : tour par tour, chrono qui repart seul, pause plus longue entre deux tours', () => {
    const moves = [
      { name: 'Squats sautés', sets: 2, reps: '40 s', how: null, avoid: null },
      { name: 'Mountain climbers', sets: 2, reps: '40 s', how: null, avoid: null },
    ]
    const pace = { restSeconds: 20, roundRestSeconds: 60, flowing: true, circuit: true, summary: true, restLabel: 'Récupère' }
    expect(buildSteps(moves, true).map(step => [step.exercise, step.set])).toEqual([[0, 1], [1, 1], [0, 2], [1, 2]])
    render(<GuidedStrength sessionId="hiit:t" title="HIIT" exercises={moves} canComplete={false} pace={pace} onComplete={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText('Tour 1 sur 2 · exercice 1 sur 2')).toBeTruthy()
    click('Démarrer le chrono')
    wait(40)
    expect(screen.getByText('Récupère')).toBeTruthy()
    wait(20)
    // Le chrono du deuxième exercice est déjà lancé.
    expect(screen.getByText('Tour 1 sur 2 · exercice 2 sur 2')).toBeTruthy()
    wait(40)
    expect(screen.getByText('Fin du tour 1 : souffle')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('1:00')
    wait(60)
    expect(screen.getByText('Tour 2 sur 2 · exercice 1 sur 2')).toBeTruthy()
    wait(40)
    wait(20)
    wait(40)
    expect(screen.getByText('Bien joué, c’est fini')).toBeTruthy()
    expect(screen.getByText('4/4')).toBeTruthy()
  })
})
