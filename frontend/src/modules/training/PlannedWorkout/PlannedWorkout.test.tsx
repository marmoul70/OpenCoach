import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../navigation/navigationRoute', () => ({ openRouteSuggestion: vi.fn() }))

import { openRouteSuggestion } from '../../navigation/navigationRoute'
import type { SessionBrief, SessionGuidance, SessionGuidanceStep } from '../sessionGuidanceApi'
import type { TrainingSession } from '../types'

import { PlannedWorkout } from './PlannedWorkout'
import { SessionContext } from './SessionContext'

const bpm = (label: string, minimum: number, maximum: number) => ({
  reference: 'heart_rate', label, minimum, maximum, unit: 'bpm',
  speed_min_kmh: null, speed_max_kmh: null, pace_fastest_seconds_per_km: null, pace_slowest_seconds_per_km: null,
})
const vma = (minimum: number, maximum: number, fast: number, slow: number) => ({
  reference: 'vma_percent', label: 'Pourcentage de VMA', minimum, maximum, unit: '% VMA',
  speed_min_kmh: 3600 / slow, speed_max_kmh: 3600 / fast, pace_fastest_seconds_per_km: fast, pace_slowest_seconds_per_km: slow,
})

function step(title: string, overrides: Partial<SessionGuidanceStep> = {}): SessionGuidanceStep {
  return {
    title, description: `Consigne : ${title}.`, duration_minutes: 20, intensity_target: null, heart_rate_target: null,
    intensity_targets: [bpm('Z2', 140, 150)], repetitions: null, work_distance_meters: null,
    repetition_fast_seconds: null, repetition_slow_seconds: null, recovery_description: null, guide: 'heart_rate', ...overrides,
  }
}

const brief: SessionBrief = {
  key_title: 'Pars doucement.', key_detail: 'La fin compte.', key_alert: false, fuel_minutes: [],
  tiles: [{ category: 'terrain', title: 'Terrain plat', detail: 'Sans feu', text: 'Une longue ligne droite.' }],
}

const seuil: SessionGuidance = {
  session_type: 'threshold', objective: 'Tenir l’allure.', coach_rationale: 'Parce que.', terrain_recommendation: 'Plat.',
  preparation: [], warmup: [step('Échauffement')],
  main_set: [step('Bloc seuil', {
    guide: 'pace', duration_minutes: 23, intensity_targets: [bpm('Z4', 160, 168), vma(83, 86, 280, 290)],
    intervals: [{ work: '4 × 5 min', recovery: '1 min en trottinant' }], work_total: '20 min',
  })],
  cooldown: [step('Retour au calme', { duration_minutes: 12 })],
  execution_advice: ['Régularité avant tout.'], warnings: ['Départ trop rapide.'], analysis_targets: ['pace'], exercises: [], brief,
}

function session(overrides: Partial<TrainingSession> = {}): TrainingSession {
  return {
    id: 's1', date: '2026-01-14', type: 'threshold', sportType: 'Run', title: 'Travail au seuil', description: '',
    durationMinutes: 55, intensity: 'hard', status: 'planned', ...overrides,
  } as TrainingSession
}

afterEach(cleanup)

describe('PlannedWorkout', () => {
  it('montre un seul repère par étape et garde les autres pour le panneau', async () => {
    render(<PlannedWorkout session={session()} guidance={seuil} drills={<button type="button">Gammes</button>} />)
    const work = screen.getByRole('button', { name: /Bloc seuil/ })
    expect(work.textContent).toContain('4 × 5 min')
    expect(work.textContent).toContain('4:40–4:50 /km')
    expect(work.textContent).toContain('récup. 1 min')
    expect(work.textContent).not.toContain('km/h')
    const hero = within(screen.getByRole('region', { name: 'Le cœur de la séance' }))
    expect(hero.getByText('4 × 5 min')).toBeTruthy()
    expect(hero.getByText('Bloc seuil')).toBeTruthy()
    expect(hero.getByText('1 min')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Échauffement/ }).textContent).toContain('140–150 bpm')
    expect(screen.getByRole('button', { name: 'Gammes' })).toBeTruthy()
    expect(screen.getByText('Pars doucement.')).toBeTruthy()

    fireEvent.click(work)
    const panel = within(await screen.findByRole('dialog'))
    expect(panel.getByText('83–86 %')).toBeTruthy()
    expect(panel.getByText('160–168 bpm')).toBeTruthy()
    expect(panel.getByText(/20 min d’effort au total/)).toBeTruthy()
    expect(panel.getByText('Régularité avant tout.')).toBeTruthy()
  })

  it('ne parle de la montre que si la séance y est envoyée', () => {
    const { rerender, container } = render(<PlannedWorkout session={session()} guidance={seuil} />)
    expect(container.textContent).toContain('Suis l’allure sur le travail, la FC le reste du temps.')
    rerender(<PlannedWorkout session={session({ corosSyncStatus: 'synced' })} guidance={seuil} />)
    expect(container.textContent).toContain('Ta montre te guide : à l’allure sur le travail, à la FC le reste du temps.')
  })

  it('propose un parcours depuis la case terrain', async () => {
    render(<PlannedWorkout session={session()} guidance={seuil} />)
    fireEvent.click(screen.getByRole('button', { name: /Terrain plat/ }))
    expect(await screen.findByText('Une longue ligne droite.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Proposer un parcours' }))
    expect(openRouteSuggestion).toHaveBeenCalledWith('s1')
  })

  it('séance faite : ni consigne ni cases', () => {
    render(<PlannedWorkout session={session({ status: 'completed' })} guidance={{ ...seuil, brief: null }} />)
    expect(screen.queryByText('Avant de partir')).toBeNull()
    expect(screen.getByRole('button', { name: /Bloc seuil/ })).toBeTruthy()
  })

  it('endurance facile : seul le haut de la FC compte', () => {
    const easy = { ...seuil, warmup: [], cooldown: [], main_set: [step('Endurance facile', { intensity_targets: [bpm('Z1-Z2', 60, 150)] })] }
    render(<PlannedWorkout session={session({ type: 'aerobic_easy' })} guidance={easy} />)
    expect(screen.getByRole('button', { name: /Endurance facile/ }).textContent).toContain('moins de 150 bpm')
  })

  it('pyramide : les paliers dans le panneau', async () => {
    const pyramid = { ...seuil, main_set: [step('VMA', {
      guide: 'pace', interval_rounds: 2, intervals: [{ work: '1 min', recovery: '30 s en marchant' }, { work: '2 min', recovery: '1 min en marchant' }],
    })] }
    render(<PlannedWorkout session={session()} guidance={pyramid} />)
    const row = screen.getByRole('button', { name: /VMA/ })
    expect(row.textContent).toContain('2 × 2 paliers')
    fireEvent.click(row)
    const panel = within(await screen.findByRole('dialog'))
    expect(panel.getByText('Déroulé · 2 fois')).toBeTruthy()
    expect(panel.getByText('récup. 30 s en marchant')).toBeTruthy()
  })

  it('renforcement : la liste des exercices, le geste dans un panneau', async () => {
    const strength: SessionGuidance = {
      ...seuil, session_type: 'strength_core', warmup: [step('Mobilité')], cooldown: [], brief: { ...brief, tiles: [] },
      main_set: [step('Gainage', { description: 'Exercices :\n1) Gainage ventral 3 × 30 s\nRécupération 60 à 90 s entre les séries.' })],
      exercises: [{ name: 'Gainage ventral', sets: 3, reps: '30 s', how: 'Corps aligné.', avoid: 'le dos creusé.', breath: 'Souffle calme.' }],
    }
    const { container } = render(<PlannedWorkout session={session({ type: 'strength_core' as TrainingSession['type'] })} guidance={strength} />)
    expect(container.textContent).toContain('Entre les séries : 60 à 90 s.')
    fireEvent.click(screen.getByRole('button', { name: /Gainage ventral/ }))
    expect(await screen.findByText('Le dos creusé.')).toBeTruthy()
    expect(screen.getByText('Souffle calme.')).toBeTruthy()
  })
})

it('Comprendre la séance garde tous les conseils', () => {
  const { container } = render(<SessionContext guidance={{ ...seuil, preparation: ['Bien dormir.'], personal_advice: [{ category: 'race', title: 'Vers ta course', message: 'Dans 7 semaines.' }] }} />)
  for (const text of ['Tenir l’allure.', 'Parce que.', 'Plat.', 'Bien dormir.', 'Régularité avant tout.', 'Départ trop rapide.', 'Dans 7 semaines.']) {
    expect(container.textContent).toContain(text)
  }
})
