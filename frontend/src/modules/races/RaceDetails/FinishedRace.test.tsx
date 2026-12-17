import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { fetchActivityDetailById, stub } = vi.hoisted(() => ({
  fetchActivityDetailById: vi.fn(),
  stub: (name: string) => () => <div>{name}</div>,
}))
vi.mock('../../../core/activities', () => ({ fetchActivityDetailById }))
vi.mock('../../activities/ActivityDetailPage/ActivityEquipmentCard', () => ({ ActivityEquipmentCard: stub('matériel') }))
vi.mock('../../activities/ActivityDetailPage/ActivityWeatherCard', () => ({ ActivityWeatherCard: stub('météo') }))
vi.mock('../../activities/ActivityDetailPage/AthleteFeelCard', () => ({ AthleteFeelCard: stub('ressenti') }))
vi.mock('../../activities/ActivityDetailPage/ClimbsCard', () => ({ ClimbsCard: stub('montées') }))
vi.mock('../../activities/ActivityDetailPage/MissingDetailNotice', () => ({ MissingDetailNotice: stub('détail absent') }))
vi.mock('../../activities/ActivityMap/ActivityMap', () => ({ ActivityMap: stub('carte') }))
vi.mock('../../activities/ActivityStreams/ActivityStreamsSection', () => ({ ActivityStreamsSection: stub('courbes') }))
vi.mock('../../nutrition/stock/FuelCard', () => ({ FuelCard: stub('prises') }))
vi.mock('./PreviousEditionSection', () => ({ PreviousEditionSection: () => null }))
vi.mock('./RaceActivityCard', () => ({ RaceActivityCard: stub('ta sortie') }))
vi.mock('./RaceDebriefSection', () => ({ RaceDebriefSection: stub('bilan') }))

import type { Race } from '../types'
import { FinishedRace } from './FinishedRace'

const race: Race = {
  id: 'r1', name: 'Trail des Crêtes', location: 'Valombre', date: '2026-12-06', type: 'trail', priority: 'training',
  distanceKm: 21, elevationGainM: 700, targetTimeMinutes: 150, status: 'completed', activityId: 'a1', ranking: 1,
  actualResult: { source: 'activity', distanceKm: 21.4, elevationGainM: 712, durationMinutes: 144 },
}
const view = { available: true, laps: [], heart_rate_zones: [], chart: [] }
const show = (value: Race) => render(<FinishedRace race={value} course={<div>parcours</div>} onEdit={() => undefined} />)

describe('FinishedRace', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('montre le bilan, la sortie entière et le prévu / réalisé', async () => {
    fetchActivityDetailById.mockResolvedValue({ id: 'a1', provider: 'coros', detail: view })
    show(race)
    for (const name of ['carte', 'courbes', 'montées', 'ta sortie', 'ressenti', 'météo', 'prises', 'matériel', 'bilan', 'parcours']) {
      expect(await screen.findByText(name)).toBeTruthy()
    }
    expect(screen.getByRole('row', { name: 'Temps 2 h 30 2 h 24' })).toBeTruthy()
    expect(screen.getByText('1er')).toBeTruthy()
  })

  it('propose de récupérer le détail quand il manque', async () => {
    fetchActivityDetailById.mockResolvedValue({ id: 'a1', provider: 'coros', detail: { ...view, available: false } })
    show(race)
    expect(await screen.findByText('détail absent')).toBeTruthy()
    expect(screen.queryByText('carte')).toBeNull()
  })

  it('se passe de sortie pour un résultat noté à la main', async () => {
    show({ ...race, activityId: undefined })
    await waitFor(() => expect(screen.getByText(/Aucune sortie associée/)).toBeTruthy())
    expect(fetchActivityDetailById).not.toHaveBeenCalled()
  })
})
