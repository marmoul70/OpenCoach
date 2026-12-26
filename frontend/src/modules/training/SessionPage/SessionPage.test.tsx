import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/training/api', async importOriginal => ({
  ...await importOriginal<typeof import('../../../core/training/api')>(),
  fetchTrainingSession: vi.fn(),
  fetchTrainingSessions: vi.fn(),
  fetchTrainingSessionActivityCandidates: vi.fn(),
  fetchTrainingSessionDebrief: vi.fn(),
  fetchTrainingEquipmentProposal: vi.fn(),
  validateTrainingSession: vi.fn(),
  reopenTrainingSession: vi.fn(),
}))
vi.mock('../../../core/activities', async importOriginal => ({
  ...await importOriginal<typeof import('../../../core/activities')>(),
  fetchActivityDetail: vi.fn(),
  fetchActivityWeather: vi.fn(async () => ({ weather: null })),
}))
vi.mock('../sessionGuidanceApi', () => ({ fetchSessionGuidance: vi.fn() }))
const goToDate = vi.fn()
vi.mock('../trainingStore', () => ({ useTrainingSessions: () => ({ goToDate }) }))
vi.mock('./SessionWeatherCard', () => ({ SessionWeatherCard: () => <p>Météo</p> }))
vi.mock('../../activities/ActivityDetailPage/ActivityEquipmentCard', () => ({ ActivityEquipmentCard: () => null }))

import { ToastProvider } from '../../../components/ui/ToastProvider'
import * as activitiesApi from '../../../core/activities'
import * as trainingApi from '../../../core/training/api'
import * as guidanceApi from '../sessionGuidanceApi'
import { parseSessionPath, sessionFromLocation } from '../sessionRoute'
import type { TrainingSession } from '../types'
import { SessionPage } from './SessionPage'


const planned: TrainingSession = {
  id: 's1', date: '2099-01-10', type: 'aerobic_easy', sportType: 'Run', title: 'Endurance facile',
  description: '', durationMinutes: 45, distanceKm: 7.5, intensity: 'easy', status: 'planned',
}

function show() {
  return render(<ToastProvider><SessionPage sessionId="s1" /></ToastProvider>)
}


describe('SessionPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn()
    vi.mocked(guidanceApi.fetchSessionGuidance).mockRejectedValue(new Error('Consignes indisponibles.'))
    vi.mocked(trainingApi.fetchTrainingSessionActivityCandidates).mockResolvedValue([])
    vi.mocked(trainingApi.fetchTrainingSessions).mockResolvedValue([])
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    window.history.replaceState(null, '', '/')
  })

  it('montre une séance prévue avec ses actions et passe à la suivante', async () => {
    vi.mocked(trainingApi.fetchTrainingSession).mockResolvedValue(planned)
    vi.mocked(trainingApi.fetchTrainingSessions).mockResolvedValue([
      planned,
      { ...planned, id: 'repos', type: 'rest', title: 'Repos', date: '2099-01-11' },
      { ...planned, id: 's2', title: 'Sortie longue', date: '2099-01-12' },
    ])
    show()
    expect(await screen.findByRole('heading', { level: 1, name: 'Endurance facile' })).toBeTruthy()
    expect(screen.getByText('7,5 km')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Entraînement prévu' })).toBeTruthy()
    // jsdom n'a pas de matchMedia : la page s'affiche en version PC.
    expect(screen.getByRole('button', { name: 'Options de la séance' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    expect(screen.getByRole('menuitem', { name: /Changer la séance/ })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Débrief du coach' })).toBeNull()

    const next = screen.getByRole('button', { name: 'Séance suivante' }) as HTMLButtonElement
    await waitFor(() => expect(next.disabled).toBe(false))
    fireEvent.click(next)
    expect(window.location.pathname).toBe('/training/s2')

    fireEvent.click(screen.getByRole('button', { name: 'Plan' }))
    expect(goToDate).toHaveBeenCalledWith('2099-01-10')
    expect(window.location.pathname).toBe('/training')
  })

  it('compare le prévu et le réalisé d’une séance terminée', async () => {
    vi.mocked(trainingApi.fetchTrainingSession).mockResolvedValue({ ...planned, date: '2026-12-10', status: 'completed', activityId: 'a1' })
    vi.mocked(trainingApi.fetchTrainingSessionDebrief).mockResolvedValue({
      id: 'd1', trainingSessionId: 's1', activityId: 'a1', goalType: 'endurance', overallStatus: 'compliant',
      objective: 'Accumuler le volume.',
      metrics: [
        { key: 'time_under_heart_rate_ceiling', label: 'Temps sous 153 bpm', importance: 'primary', status: 'ok', targetMinimum: 80, actualValue: 88.4 },
        { key: 'time_in_heart_rate_target', label: 'Temps dans la zone', importance: 'informational', status: 'not_used', targetMinimum: 80, actualValue: 41 },
      ],
      insights: { context: ['Parcours vallonné.'], comparison: 'Tu progresses.', nextStep: 'Reste sous 153 bpm.' },
      strengths: [], attentionPoints: [], debriefing: 'Bien géré.',
      derivedResults: [], analyzedAt: '2026-12-10T12:00:00',
    })
    vi.mocked(trainingApi.fetchTrainingSessionActivityCandidates).mockResolvedValue([{
      id: 'a1', provider: 'coros', providerActivityId: '42', name: 'Footing du matin', sportType: 'Run',
      matchScore: 90, bestMatch: true, sportMatches: true, sportScore: 100,
    }])
    vi.mocked(activitiesApi.fetchActivityDetail).mockResolvedValue({
      id: 'a1', moving_time_seconds: 2880, distance_m: 8100, elevation_gain_m: 60,
    } as never)
    show()
    expect(await screen.findByText('Bien géré.')).toBeTruthy()
    const table = await screen.findByRole('region', { name: 'Prévu et réalisé' })
    // Séance, sortie et débrief arrivent l'un après l'autre : attendre la ligne complète.
    await waitFor(() => {
      expect(table.textContent).toContain('45 min')
      expect(table.textContent).toContain('48 min')
    })
    expect(table.textContent).toContain('8,1 km')
    expect(table.textContent).toContain('Temps sous 153 bpm')
    expect(table.textContent).toContain('88 %')
    expect(table.textContent).not.toContain('41 %')
    const debrief = screen.getByRole('region', { name: 'Débrief du coach' })
    expect(debrief.textContent).toContain('Parcours vallonné.')
    expect(debrief.textContent).toContain('Tu progresses.')
    expect(debrief.textContent).toContain('Et maintenantReste sous 153 bpm.')
    expect(screen.queryByRole('region', { name: 'Actions' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Footing du matin/ }))
    expect(window.location.pathname).toBe('/activities/coros/42')
  })

  it('change la sortie d’une séance validée après confirmation', async () => {
    const done = { ...planned, date: '2026-12-10', status: 'completed' as const, activityId: 'a1' }
    vi.mocked(trainingApi.fetchTrainingSession).mockResolvedValue(done)
    vi.mocked(trainingApi.fetchTrainingSessionDebrief).mockRejectedValue(new Error('Pas de débrief.'))
    vi.mocked(trainingApi.fetchTrainingSessionActivityCandidates).mockResolvedValue([{
      id: 'a1', provider: 'intervals', providerActivityId: 'i1', name: 'Trail du matin', sportType: 'TrailRun',
      matchScore: 50, bestMatch: false, sportMatches: true, sportScore: 80,
    }])
    vi.mocked(activitiesApi.fetchActivityDetail).mockResolvedValue({ id: 'a1' } as never)
    vi.mocked(trainingApi.reopenTrainingSession).mockResolvedValue({ ...done, status: 'planned', activityId: undefined })
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Changer de sortie' }))
    expect(trainingApi.reopenTrainingSession).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Changer' }))
    await waitFor(() => expect(trainingApi.reopenTrainingSession).toHaveBeenCalledWith('s1'))
    expect(await screen.findByText('Sortie retirée')).toBeTruthy()
  })

  it('affiche la séance faite si la validation a abouti malgré une réponse perdue', async () => {
    const today = { ...planned, date: '2026-12-10' }
    vi.mocked(trainingApi.fetchTrainingSession)
      .mockResolvedValueOnce(today)
      .mockResolvedValue({ ...today, status: 'completed', activityId: 'a1' })
    vi.mocked(trainingApi.fetchTrainingSessionActivityCandidates).mockResolvedValue([{
      id: 'a1', provider: 'coros', providerActivityId: 'c1', name: 'Course extérieure', sportType: 'Run',
      matchScore: 0.99, bestMatch: true, sportMatches: true, sportScore: 1,
    }])
    vi.mocked(trainingApi.fetchTrainingEquipmentProposal).mockResolvedValue({ activityId: 'a1', activityCategory: 'road_running', shoes: [] })
    vi.mocked(trainingApi.validateTrainingSession).mockRejectedValue(new Error('Cette séance possède déjà une activité validée.'))
    vi.mocked(trainingApi.fetchTrainingSessionDebrief).mockResolvedValue(null)
    show()
    fireEvent.click(await screen.findByText('Meilleur choix'))
    const validate = screen.getByRole('button', { name: 'Valider la séance' }) as HTMLButtonElement
    await waitFor(() => expect(validate.disabled).toBe(false))
    fireEvent.click(validate)
    expect(await screen.findByText('Réalisée')).toBeTruthy()
    expect(screen.queryByText('Cette séance possède déjà une activité validée.')).toBeNull()
  })

  it('explique une séance introuvable', async () => {
    vi.mocked(trainingApi.fetchTrainingSession).mockRejectedValue(new Error('Cette séance est introuvable.'))
    show()
    expect(await screen.findByText('Cette séance est introuvable.')).toBeTruthy()
  })
})


describe('adresse d’une séance', () => {
  it('lit la nouvelle adresse et les anciens liens', () => {
    expect(parseSessionPath('/training')).toBeNull()
    expect(parseSessionPath('/training/abc')).toBe('abc')
    expect(sessionFromLocation({ pathname: '/training', search: '?session=abc&date=2026-12-04' })).toBe('abc')
  })
})
