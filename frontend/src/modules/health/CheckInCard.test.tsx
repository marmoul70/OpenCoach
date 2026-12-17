import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('../../core/checkin', async importOriginal => ({
  ...await importOriginal<typeof import('../../core/checkin')>(),
  fetchTodayCheckIn: vi.fn(),
  fetchCheckInHistory: vi.fn(),
}))

import { fetchCheckInHistory, fetchTodayCheckIn, type DailyCheckInState } from '../../core/checkin'
import { CheckInCard } from './CheckInCard'

afterEach(() => { cleanup(); vi.clearAllMocks() })

const today = (energy: number, wellness: number): DailyCheckInState => ({
  checkin: { id: 'c1', date: '2026-12-17', energy_rating: energy, pain_wellness_rating: wellness, illness: false, unavailable: false, pain_locations: [], note: null },
  planned_sessions: [],
  adaptation: null,
})
const history = (values: (number | null)[]) => values.map((value, index) => ({
  day: `2026-12-${11 + index}`, energy_rating: value, pain_wellness_rating: value, illness: false, unavailable: false,
}))

it('montre les notes, la semaine et ouvre la page Ressenti', async () => {
  vi.mocked(fetchTodayCheckIn).mockResolvedValue(today(4, 5))
  vi.mocked(fetchCheckInHistory).mockResolvedValue(history([3, 3, null, 3, 3, 4, 5]))
  const open = vi.fn()
  render(<CheckInCard onOpen={open} />)
  expect(await screen.findByText('Bon ressenti')).toBeTruthy()
  expect(screen.getByText('Mieux que le reste de ta semaine.')).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(7)
  expect(screen.getByText('dimanche : pas noté')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Modifier mon ressenti' }))
  expect(open).toHaveBeenCalled()
})

it('reste lisible sans historique, avec une note basse', async () => {
  vi.mocked(fetchTodayCheckIn).mockResolvedValue(today(2, 4))
  vi.mocked(fetchCheckInHistory).mockRejectedValue(new Error('panne'))
  render(<CheckInCard onOpen={vi.fn()} />)
  expect(await screen.findByText('À surveiller')).toBeTruthy()
  expect(screen.queryByRole('list')).toBeNull()
})

it('invite à noter quand rien n’est renseigné', async () => {
  vi.mocked(fetchTodayCheckIn).mockResolvedValue(null)
  vi.mocked(fetchCheckInHistory).mockResolvedValue(history([null, null, null, null, null, null, null]))
  const open = vi.fn()
  render(<CheckInCard onOpen={open} />)
  expect(await screen.findByText('Comment tu te sens ?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Noter mon ressenti' }))
  expect(open).toHaveBeenCalled()
})
