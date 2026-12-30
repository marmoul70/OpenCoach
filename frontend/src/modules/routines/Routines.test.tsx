import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { breathAt, totalCycles } from './breathingSteps'
import { BreathingButton, DrillsButton, GymButton, ProprioceptionButton } from './RoutineButtons'
import type { BreathingExercise } from './routinesApi'
import { ToastProvider } from '../../components/ui/ToastProvider'

const square: BreathingExercise = {
  key: 'square', name: 'Avant le départ', focus: 'Calme le trac.', how: 'Debout.',
  inhale: 4, hold: 4, exhale: 4, hold_after: 4, minutes: 3,
}

describe('respiration', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('enchaîne les phases et gonfle puis vide le cercle', () => {
    expect(totalCycles(square)).toBe(11)
    expect(breathAt(square, 0)).toMatchObject({ phase: 'inhale', left: 4, fill: 0, cycle: 1 })
    expect(breathAt(square, 2).fill).toBeCloseTo(0.5)
    expect(breathAt(square, 5)).toMatchObject({ phase: 'hold', fill: 1 })
    expect(breathAt(square, 10)).toMatchObject({ phase: 'exhale', left: 2 })
    expect(breathAt(square, 13)).toMatchObject({ phase: 'holdAfter', fill: 0 })
    expect(breathAt(square, 16)).toMatchObject({ phase: 'inhale', cycle: 2 })
    expect(breathAt(square, 11 * 16).finished).toBe(true)
    const coherence = { ...square, inhale: 5, hold: 0, exhale: 5, hold_after: 0, minutes: 5 }
    expect(breathAt(coherence, 5)).toMatchObject({ phase: 'exhale', left: 5 })
  })

  it('ouvre les exercices et les repères en courant', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      exercises: [square], running_tips: [{ title: 'Point de côté', text: 'Ralentis.' }],
    }))))
    render(<BreathingButton />)
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }))
    expect(await screen.findByText('Point de côté')).toBeTruthy()
    expect(screen.getByText('Rythme : inspire 4 s, garde 4 s, expire 4 s, vide 4 s')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }))
    expect(screen.getByRole('dialog', { name: 'Avant le départ' })).toBeTruthy()
  })

  it('ouvre les gammes demandées par la séance', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ routines: [{
      key: 'classic', name: 'Gammes classiques', focus: 'Avant le seuil.', minutes: 5, change_seconds: 20,
      exercises: [{ name: 'Skipping bas', sets: 1, reps: '15 s', how: 'Petits pas.', avoid: 'Talons.', breath: 'Respire.' }],
    }] }))))
    render(<DrillsButton routine="classic" label="Gammes de fin d’échauffement" />)
    fireEvent.click(screen.getByRole('button', { name: 'Gammes de fin d’échauffement' }))
    expect(await screen.findByText('Gammes classiques')).toBeTruthy()
    expect(screen.getByText(/ligne droite plate de 20 à 30 m/)).toBeTruthy()
  })

  it('ouvre une séance de proprioception de la bibliothèque', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ routines: [{
      key: 'basics', name: 'Équilibre de base', focus: 'Pour commencer.', minutes: 9, change_seconds: 15,
      exercises: [{ name: 'Équilibre sur une jambe', sets: 2, reps: '30 s par jambe', how: 'Pieds nus.', avoid: 'Genou verrouillé.', breath: 'Respire.' }],
    }] })))
    vi.stubGlobal('fetch', fetchMock)
    render(<ProprioceptionButton routine="Équilibre de base" />)
    fireEvent.click(screen.getByRole('button', { name: 'Faire cette séance' }))
    expect(await screen.findByText('Équilibre de base')).toBeTruthy()
    expect(fetchMock.mock.calls[0]).toEqual(['/api/coach/proprioception'])
    expect(screen.getByText(/près d’un mur ou d’une chaise/)).toBeTruthy()
  })

  it('lance une séance de musculation en renforcement guidé, sans validation', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ sessions: [{
      key: 'arms', name: 'Bras', focus: 'Biceps et triceps.', equipment: 'Deux haltères.', minutes: 31,
      exercises: [{ name: 'Curl biceps haltères', sets: 3, reps: '12', how: 'Coudes collés.', avoid: 'Balancer.', breath: 'Souffle.' }],
    }] })))
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><GymButton session="Bras" /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer la séance guidée' }))
    expect(await screen.findByRole('dialog', { name: 'Séance guidée : Bras' })).toBeTruthy()
    expect(fetchMock.mock.calls[0]).toEqual(['/api/coach/gym'])
    expect(screen.getByText('Tour 1 sur 3 · exercice 1 sur 1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Passer l’exercice' }))
    fireEvent.click(screen.getByRole('button', { name: 'Passer l’exercice' }))
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    expect(screen.queryByRole('button', { name: 'Marquer comme faite' })).toBeNull()
    expect(screen.getByText(/ne compte pas dans ton programme/)).toBeTruthy()
  })
})
