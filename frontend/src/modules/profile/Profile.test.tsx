import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const profile = {
  identity: { firstName: 'Camille', lastName: 'Test', birthDate: '1990-01-01' },
  body: { heightCm: 175, weightKg: 70 },
  physiology: {
    vma: 16, maxHeartRate: 188, restingHeartRate: 52, thresholdHeartRate1: 150, thresholdHeartRate2: 170,
    heartRateZones: { z1: { maxBpm: 144 }, z2: { maxBpm: 153 }, z3: { maxBpm: 162 }, z4: { maxBpm: 172 }, z5: { maxBpm: 188 } },
  },
  training: { weeklySessions: 4, weeklyDurationMinutes: 300, weeklyDistanceKm: 50, availableDays: [0, 2, 4, 6], experience: 'intermediate', fatigueTolerance: 'normal', sportDisciplines: ['road_running', 'trail_running'] },
}

const update = vi.fn(async (change: (current: typeof profile) => typeof profile) => change(profile))

vi.mock('../../core/profile', () => ({
  useAthleteProfile: () => profile,
  updateAthleteProfile: (change: (current: typeof profile) => typeof profile) => update(change),
}))
vi.mock('./LevelSuggestionCard', () => ({ LevelSuggestionCard: () => null }))
vi.mock('./PaceSuggestionCard', () => ({ PaceSuggestionCard: () => null }))
vi.mock('./Profile/ThresholdSuggestionCard', () => ({ ThresholdSuggestionCard: () => null }))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { Profile } from './Profile'

afterEach(() => {
  cleanup()
  update.mockClear()
})

describe('Profil sportif', () => {
  it('montre la VMA, les allures qu’elle donne, les zones et la semaine type', () => {
    render(<ToastProvider><Profile /></ToastProvider>)
    expect(screen.getByText('5:00')).toBeTruthy()
    expect(screen.getByText('4:26')).toBeTruthy()
    expect(screen.getByText('163–172 bpm')).toBeTruthy()
    expect(screen.getByLabelText('Mardi : pas disponible')).toBeTruthy()
    expect(screen.getByText('intermédiaire')).toBeTruthy()
  })

  it('modifie la VMA dans un panneau, virgule acceptée', async () => {
    render(<ToastProvider><Profile /></ToastProvider>)
    fireEvent.click(screen.getByLabelText('Modifier tes repères'))
    fireEvent.change(screen.getByLabelText('VMA'), { target: { value: '16,5' } })
    fireEvent.click(screen.getByText('Enregistrer'))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const saved = await update.mock.results[0].value
    expect(saved.physiology.vma).toBe(16.5)
    expect(saved.physiology.maxHeartRate).toBe(188)
  })

  it('enregistre la semaine type avec le temps en heures', async () => {
    render(<ToastProvider><Profile /></ToastProvider>)
    fireEvent.click(screen.getByLabelText('Modifier ta semaine type'))
    fireEvent.change(screen.getByLabelText('Temps'), { target: { value: '5,5' } })
    fireEvent.click(screen.getByLabelText('Mardi'))
    fireEvent.click(screen.getByText('Enregistrer'))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const saved = await update.mock.results[0].value
    expect(saved.training.weeklyDurationMinutes).toBe(330)
    expect(saved.training.availableDays).toEqual([0, 1, 2, 4, 6])
  })

  it('explique chaque niveau et enregistre le niveau et la tolérance', async () => {
    render(<ToastProvider><Profile /></ToastProvider>)
    fireEvent.click(screen.getByLabelText('Modifier ta semaine type'))
    fireEvent.change(screen.getByLabelText('Ton niveau'), { target: { value: 'beginner' } })
    expect(screen.getByText(/Une seule séance dure par semaine/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Ta tolérance à la fatigue'), { target: { value: 'prudent' } })
    expect(screen.getByText(/toutes les 3 semaines/)).toBeTruthy()
    fireEvent.click(screen.getByText('Enregistrer'))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const saved = await update.mock.results[0].value
    expect(saved.training).toMatchObject({ experience: 'beginner', fatigueTolerance: 'prudent' })
  })
})
