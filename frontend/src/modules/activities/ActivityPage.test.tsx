import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

vi.mock('../../components/ui/ToastProvider', () => ({
  useToast: () => ({ toast: vi.fn() }),
}))

vi.mock('../../core/activities', async importOriginal => ({
  ...await importOriginal<typeof import('../../core/activities')>(),
  fetchActivities: vi.fn(),
  fetchActivityPreviews: vi.fn().mockResolvedValue({}),
}))

vi.mock('../../core/training/api', async importOriginal => ({
  ...await importOriginal<typeof import('../../core/training/api')>(),
  fetchTrainingSessions: vi.fn(),
}))

import * as activitiesApi from '../../core/activities'
import type {
  ActivitySummary,
} from '../../core/activities'
import * as trainingApi from '../../core/training/api'
import {
  ActivityPage,
} from './ActivityPage'
import {
  useActivityPage,
} from './ActivityPage/useActivityPage'


function activity(
  name: string,
  sport: string,
  daysAgo: number,
  distanceKm: number,
): ActivitySummary {
  const date = new Date('2026-12-03T08:00:00')
  date.setDate(date.getDate() - daysAgo)

  return {
    provider: 'coros',
    provider_activity_id: name,
    name,
    sport_type: sport,
    start_at: date.toISOString(),
    moving_time_seconds: 3600,
    distance_m: distanceKm * 1000,
    elevation_gain_m: 100,
  }
}

const ACTIVITIES = [
  activity('Footing matinal', 'running', 1, 10),
  activity('Sortie trail longue', 'trail_running', 5, 25),
  activity('Footing ancien', 'running', 60, 8),
]


describe('useActivityPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00'))
    vi.mocked(activitiesApi.fetchActivities).mockResolvedValue(ACTIVITIES)
    vi.mocked(trainingApi.fetchTrainingSessions).mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('charge et filtre les 7 derniers jours par défaut, du plus récent au plus ancien', async () => {
    const { result } = renderHook(() => useActivityPage())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(activitiesApi.fetchActivities).toHaveBeenCalledWith('2026-11-20')

    expect(result.current.filteredActivities.map(a => a.name)).toEqual([
      'Footing matinal',
      'Sortie trail longue',
    ])
    expect(result.current.summary).toEqual({
      count: 2,
      distanceM: 35000,
      durationSeconds: 7200,
      elevationM: 200,
    })
    expect(result.current.filtersAreActive).toBe(false)
  })

  it('combine période, recherche, sport et tri, puis réinitialise', async () => {
    const { result } = renderHook(() => useActivityPage())
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => result.current.setPeriod('all'))
    await waitFor(() => expect(result.current.refreshing).toBe(false))
    expect(activitiesApi.fetchActivities).toHaveBeenLastCalledWith(null)
    expect(result.current.filteredActivities).toHaveLength(3)

    act(() => result.current.setSearch('  FOOTING '))
    expect(result.current.filteredActivities.map(a => a.name)).toEqual([
      'Footing matinal',
      'Footing ancien',
    ])

    act(() => result.current.setSort('distance'))
    expect(result.current.filteredActivities[0].name).toBe('Footing matinal')

    act(() => {
      result.current.setSearch('')
      result.current.setSport('trail')
    })
    expect(result.current.filteredActivities.map(a => a.name)).toEqual([
      'Sortie trail longue',
    ])
    expect(result.current.filtersAreActive).toBe(true)

    act(() => result.current.resetFilters())
    expect(result.current.filteredActivities).toHaveLength(3)
    expect(result.current.period).toBe('all')
    expect(result.current.filtersAreActive).toBe(false)
  })

  it('ne recharge pas une période plus courte que celle déjà chargée', async () => {
    const { result } = renderHook(() => useActivityPage())
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => result.current.setPeriod('1y'))
    await waitFor(() => expect(activitiesApi.fetchActivities).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.refreshing).toBe(false))

    act(() => result.current.setPeriod('30d'))
    expect(result.current.refreshing).toBe(false)
    expect(activitiesApi.fetchActivities).toHaveBeenCalledTimes(2)
  })

  it('charge les séances sur la plage des activités et les associe', async () => {
    vi.mocked(trainingApi.fetchTrainingSessions).mockResolvedValue([
      { id: 's1', activityId: 'a1', title: 'Seuil' } as never,
      { id: 's2', title: 'Sans activité' } as never,
    ])

    const { result } = renderHook(() => useActivityPage())

    await waitFor(() =>
      expect(result.current.sessionsByActivityId.size).toBe(1),
    )
    expect(trainingApi.fetchTrainingSessions).toHaveBeenCalledWith(
      '2026-10-04',
      '2026-12-02',
    )
    expect(result.current.sessionsByActivityId.get('a1')?.id).toBe('s1')
  })
})


describe('ActivityPage', () => {
  beforeEach(() => {
    vi.mocked(trainingApi.fetchTrainingSessions).mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
  })

  it('affiche l’erreur de chargement sans barre de filtres', async () => {
    vi.mocked(activitiesApi.fetchActivities).mockRejectedValue(
      new Error('API indisponible'),
    )

    render(<ActivityPage />)

    expect(await screen.findByText(/API indisponible/)).toBeTruthy()
    expect(screen.queryByLabelText('Période')).toBeNull()
  })

  it('filtre la liste depuis la barre de recherche', async () => {
    vi.mocked(activitiesApi.fetchActivities).mockResolvedValue([
      activity('Footing matinal', 'running', 1, 10),
      activity('Sortie vélo', 'cycling', 2, 40),
    ].map(a => ({ ...a, start_at: new Date().toISOString() })))

    render(<ActivityPage />)

    await waitFor(() =>
      expect(screen.getAllByText('Sortie vélo').length).toBeGreaterThan(0),
    )

    fireEvent.change(
      screen.getByPlaceholderText('Nom, sport ou date (23/12, mars…)'),
      { target: { value: 'footing' } },
    )

    expect(screen.queryAllByText('Sortie vélo')).toHaveLength(0)
    expect(screen.getAllByText('Footing matinal').length).toBeGreaterThan(0)
  })

  it('filtre par sport, montre le détail d’une barre et cherche depuis la ligne du titre', async () => {
    const now = new Date().toISOString()
    vi.mocked(activitiesApi.fetchActivities).mockResolvedValue([
      { ...activity('Footing matinal', 'running', 1, 10), start_at: now },
      { ...activity('Sortie vélo', 'cycling', 2, 40), start_at: now },
    ])

    render(<ActivityPage />)
    const card = await screen.findByRole('region', { name: 'Résumé de la période' })
    expect(card.textContent).toContain('50,0')
    expect(card.textContent).toContain('2 sorties · 2 h 00 · 200 m D+')

    fireEvent.click(screen.getByRole('button', { name: 'Course 1' }))
    expect(card.textContent).toContain('10,0')
    expect(screen.queryByText('Sortie vélo')).toBeNull()

    const bars = within(screen.getByRole('group', { name: 'Volume de la période' })).getAllByRole('button')
    expect(bars).toHaveLength(7)
    fireEvent.click(bars[0])
    expect(card.textContent).toContain('0 sortie')
    fireEvent.click(bars[0])
    expect(card.textContent).toContain('1 sortie ·')

    fireEvent.click(screen.getByRole('button', { name: 'Rechercher une sortie' }))
    const field = screen.getByLabelText('Nom ou sport')
    expect(document.activeElement).toBe(field)
    fireEvent.change(field, { target: { value: 'vélo' } })
    expect(screen.getByRole('status').textContent).toBe('0 sortie sur 7 jours')
    fireEvent.click(screen.getByRole('button', { name: 'Chercher partout' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('0 sortie depuis le début'))

    fireEvent.click(screen.getByRole('button', { name: 'Fermer la recherche' }))
    expect(screen.queryByLabelText('Nom ou sport')).toBeNull()
    expect(screen.getByRole('button', { name: '7 j' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByText('Footing matinal').length).toBeGreaterThan(0)
  })
})
