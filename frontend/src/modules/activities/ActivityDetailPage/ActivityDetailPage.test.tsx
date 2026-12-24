import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/activities', async importOriginal => ({
  ...await importOriginal<typeof import('../../../core/activities')>(),
  fetchActivityDetail: vi.fn(),
  fetchActivityWeather: vi.fn(),
  updateActivityShoe: vi.fn(),
}))

vi.mock('../../../core/training/api', async importOriginal => ({
  ...await importOriginal<typeof import('../../../core/training/api')>(),
  fetchTrainingSessionDebrief: vi.fn(),
}))

vi.mock('../../training/sessionGuidanceApi', async importOriginal => ({
  ...await importOriginal<typeof import('../../training/sessionGuidanceApi')>(),
  fetchSessionGuidance: vi.fn(),
}))

import * as activitiesApi from '../../../core/activities'
import type { ActivityDetailResponse } from '../../../core/activities'
import * as trainingApi from '../../../core/training/api'
import * as guidanceApi from '../../training/sessionGuidanceApi'
import { activityPath, isActivitiesPath, parseActivityPath } from '../activityRoute'
import { ActivityDetailPage } from './ActivityDetailPage'
import { ToastProvider } from '../../../components/ui/ToastProvider'
import { buildActivityMetrics } from './activityMetrics'

beforeEach(() => {
  // jsdom n'implémente pas le défilement.
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
  vi.mocked(activitiesApi.fetchActivityWeather).mockResolvedValue({
    available: true,
    location: 'gps',
    weather: {
      temperature_c: -2.2,
      temperature_min_c: -2.3,
      temperature_max_c: -2.1,
      apparent_temperature_c: -5.4,
      humidity_percent: 94,
      precipitation_mm: 0,
      wind_speed_kmh: 5,
      wind_direction_deg: 267,
      weather_code: 48,
    },
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const detail: ActivityDetailResponse = {
  id: 'a1',
  provider: 'coros',
  provider_activity_id: '482',
  name: 'Trail du matin',
  sport_type: 'Trail',
  start_at: '2026-12-08T08:47:01',
  start_at_local: '2026-12-08T09:47:01',
  distance_m: 9920,
  elapsed_time_seconds: 3580,
  moving_time_seconds: 3490,
  elevation_gain_m: 187,
  elevation_loss_m: 189,
  average_heart_rate: 144,
  max_heart_rate: 162,
  average_speed_mps: 2.84,
  average_power_w: 258,
  average_cadence: 176,
  average_stride_m: null,
  calories: 678,
  training_load: 75,
  coros_detail: { text: 'Average Pace: 5:52 /km\nAerobic TE: 3.1\nTraining Focus: Base aérobie\nPerceived Effort: Easy' },
  athlete_feel: { source: 'coros', level: 2, label: 'Facile', raw: 'Easy' },
  coros_record: null,
  device_name: 'COROS PACE 4 Pro',
  detail: { available: false, laps: [], heart_rate_zones: [], chart: [] },
  training_session: { id: 's1', title: 'Endurance facile', type: 'aerobic_easy', date: '2026-12-08', status: 'completed' },
  coach_analysis: {
    summary: "Sortie d'endurance, bien maîtrisée.",
    observations: ['Sortie en endurance : 88 % du temps en Z1–Z2.'],
    advice: ['Récupération normale : tu peux suivre le programme prévu.'],
    metrics: {},
  },
  navigation: {
    previous: { provider: 'coros', provider_activity_id: '481', name: 'Pool Swim' },
    next: null,
  },
  equipment: {
    shoe: { id: 'trabuco', model: 'Trabuco 14', brand: 'Asics', category: 'trail', distance_km: 895.9, active: true },
    shoe_options: [
      { id: 'nimbus', model: 'Gel-Nimbus 27', brand: 'Asics', category: 'road', distance_km: 503, active: true },
      { id: 'trabuco', model: 'Trabuco 14', brand: 'Asics', category: 'trail', distance_km: 895.9, active: true },
    ],
    shoe_editable: true,
    watch: 'COROS PACE 4 Pro',
  },
}

describe('ActivityDetailPage', () => {
  it('affiche la sortie, l’analyse du coach, la séance et les consignes', async () => {
    vi.mocked(activitiesApi.fetchActivityDetail).mockResolvedValue(detail)
    vi.mocked(trainingApi.fetchTrainingSessionDebrief).mockResolvedValue(null)
    vi.mocked(guidanceApi.fetchSessionGuidance).mockRejectedValue(new Error('Consignes indisponibles.'))
    const onNavigate = vi.fn()
    const onBack = vi.fn()

    render(<ToastProvider><ActivityDetailPage activity={{ provider: 'coros', providerActivityId: '482' }} onBack={onBack} onNavigate={onNavigate} /></ToastProvider>)

    await waitFor(() => expect(screen.getByText('Trail du matin')).toBeTruthy())
    expect(screen.getByText('COROS PACE 4 Pro')).toBeTruthy()
    expect(screen.getByText('9,92')).toBeTruthy()
    expect(screen.getByText('5:52')).toBeTruthy()

    // Sur PC, l'analyse du coach est en tête de la colonne de droite.
    expect(screen.getByText('Analyse du coach')).toBeTruthy()
    expect(screen.getByText("Sortie d'endurance, bien maîtrisée.")).toBeTruthy()
    expect(screen.getByText('Conseils pour la suite')).toBeTruthy()

    // Bilan de la montre en tuile.
    fireEvent.click(screen.getByText('Bilan de la montre'))
    expect(screen.getByText('Base aérobie')).toBeTruthy()
    // Ressenti : le bonhomme remplace la ligne « Effort perçu » du bilan.
    expect(screen.queryByText('Effort perçu')).toBeNull()
    fireEvent.click(screen.getAllByLabelText('Fermer')[0])
    expect(screen.getByText('Ton ressenti')).toBeTruthy()
    expect(screen.getByText('Facile')).toBeTruthy()

    await waitFor(() => expect(screen.getByText('Pas encore de débrief pour cette séance.')).toBeTruthy())
    expect(trainingApi.fetchTrainingSessionDebrief).toHaveBeenCalledWith('s1')
    fireEvent.click(screen.getByText('Consignes données par le coach'))
    expect(screen.getByText('Consignes indisponibles.')).toBeTruthy()

    // Météo pendant la sortie : résumé dans « Autour de la sortie », détail dans un panneau.
    await waitFor(() => expect(screen.getByText(/^-2 °C/)).toBeTruthy())
    expect(activitiesApi.fetchActivityWeather).toHaveBeenCalledWith('a1')
    fireEvent.click(screen.getByText('Météo'))
    expect(screen.getByText('5 km/h O')).toBeTruthy()
    expect(screen.getAllByText(/ressenti -5 °C/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByLabelText('Fermer')[0])

    // Matériel : changement de paire.
    expect(screen.getByText('895,9 km au compteur')).toBeTruthy()
    fireEvent.click(screen.getByText('Chaussures'))
    vi.mocked(activitiesApi.updateActivityShoe).mockResolvedValue({
      ...detail.equipment!,
      shoe: { id: 'nimbus', model: 'Gel-Nimbus 27', brand: 'Asics', category: 'road', distance_km: 512.9, active: true },
    })
    fireEvent.change(screen.getByLabelText('Chaussures de la sortie'), { target: { value: 'nimbus' } })
    await waitFor(() => expect(screen.getAllByText('512,9 km au compteur').length).toBe(2))
    expect(activitiesApi.updateActivityShoe).toHaveBeenCalledWith('a1', 'nimbus')
    fireEvent.click(screen.getAllByLabelText('Fermer')[0])

    fireEvent.click(screen.getByLabelText('Sortie précédente'))
    expect(onNavigate).toHaveBeenCalledWith({ provider: 'coros', providerActivityId: '481' })
    expect((screen.getByLabelText('Sortie suivante') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByText('Activités'))
    expect(onBack).toHaveBeenCalled()
  })

  it('sur téléphone, le verdict du coach est dans l’en-tête et ouvre l’analyse', async () => {
    const original = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia
    try {
      vi.mocked(activitiesApi.fetchActivityDetail).mockResolvedValue(detail)
      vi.mocked(trainingApi.fetchTrainingSessionDebrief).mockResolvedValue(null)
      render(<ToastProvider><ActivityDetailPage activity={{ provider: 'coros', providerActivityId: '482' }} onBack={vi.fn()} onNavigate={vi.fn()} /></ToastProvider>)
      await waitFor(() => expect(screen.getByText('Trail du matin')).toBeTruthy())
      expect(screen.queryByText('Conseils pour la suite')).toBeNull()
      fireEvent.click(screen.getByText("Sortie d'endurance, bien maîtrisée."))
      expect(screen.getByRole('dialog', { name: 'Analyse du coach' })).toBeTruthy()
      expect(screen.getByText('Conseils pour la suite')).toBeTruthy()
    } finally {
      window.matchMedia = original
    }
  })

  it('affiche une erreur de chargement', async () => {
    vi.mocked(activitiesApi.fetchActivityDetail).mockRejectedValue(new Error('Activité introuvable.'))
    render(<ToastProvider><ActivityDetailPage activity={{ provider: 'coros', providerActivityId: 'x' }} onBack={vi.fn()} onNavigate={vi.fn()} /></ToastProvider>)
    await waitFor(() => expect(screen.getByText('Activité introuvable.')).toBeTruthy())
  })
})

describe('activityRoute', () => {
  it('lit et construit l’adresse d’une sortie', () => {
    expect(parseActivityPath('/activities/coros/482')).toEqual({ provider: 'coros', providerActivityId: '482' })
    expect(parseActivityPath('/activities')).toBeNull()
    expect(parseActivityPath('/training')).toBeNull()
    expect(activityPath({ provider: 'coros', providerActivityId: 'a b' })).toBe('/activities/coros/a%20b')
    expect(activityPath(null)).toBe('/activities')
    expect(isActivitiesPath('/activities/coros/1')).toBe(true)
    expect(isActivitiesPath('/activitiesx')).toBe(false)
  })
})

describe('activityMetrics', () => {
  it('masque les indicateurs absents et calcule l’allure à défaut du résumé', () => {
    const { metrics } = buildActivityMetrics({ ...detail, coros_detail: null, average_power_w: null })
    const labels = metrics.map(metric => metric.label)
    expect(labels).not.toContain('Puissance')
    expect(labels).not.toContain('Meilleur km')
    expect(metrics.find(metric => metric.label === 'Allure moyenne')?.value).toBe('5:52 /km')
  })
})
