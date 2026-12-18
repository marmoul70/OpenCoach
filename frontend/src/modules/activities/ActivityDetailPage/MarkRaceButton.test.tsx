import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ActivityDetailResponse } from '../../../core/activities'

const mocks = vi.hoisted(() => ({ races: [] as object[], add: vi.fn(), open: vi.fn(), toast: vi.fn() }))
vi.mock('../../races/raceStore', () => ({ useRaces: () => ({ races: mocks.races, addRace: mocks.add }) }))
vi.mock('../../races/raceRoute', () => ({ openRacePage: mocks.open }))
vi.mock('../../../components/ui/ToastProvider', () => ({ useToast: () => ({ toast: mocks.toast }) }))

import { MarkRaceButton } from './MarkRaceButton'
import { raceTypeOf } from './raceType'

const detail = {
  id: 'a1', name: 'Trail des Crêtes', sport_type: 'Trail', start_at: '2026-05-17T06:00:00Z', start_at_local: '2026-05-17T08:00:00',
  distance_m: 34120, elevation_gain_m: 2140.4, race: null,
} as unknown as ActivityDetailResponse

describe('MarkRaceButton', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.races = []; mocks.add.mockResolvedValue({ id: 'r1', name: 'Trail des Crêtes' }) })
  afterEach(cleanup)

  it('crée la course terminée, associée à la sortie', async () => {
    const onSaved = vi.fn()
    render(<MarkRaceButton detail={detail} onSaved={onSaved} />)
    fireEvent.click(screen.getByRole('button', { name: 'C’était une course' }))
    fireEvent.change(screen.getByLabelText('Classement'), { target: { value: '88e' } })
    fireEvent.change(screen.getByLabelText('Ton objectif ce jour-là, heures'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter à mes courses' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(mocks.add).toHaveBeenCalledWith({
      date: '2026-05-17', name: 'Trail des Crêtes', location: '', raceType: 'trail', priority: 'training', distanceKm: 34.1,
      elevationGainM: 2140, targetTimeMinutes: 300, status: 'completed', ranking: 88, activityId: 'a1',
    })
  })

  it('renvoie vers la course déjà inscrite ce jour-là', () => {
    mocks.races = [{ id: 'p1', name: 'Trail prévu', date: '2026-05-17' }, { id: 'p2', name: 'Autre jour', date: '2026-05-18' }]
    render(<MarkRaceButton detail={detail} onSaved={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'C’était une course' }))
    expect(screen.queryByText('Autre jour')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Trail prévu' }))
    expect(mocks.open).toHaveBeenCalledWith('p1')
  })

  it('n’apparaît ni pour un autre sport, ni pour une course déjà associée', () => {
    const { container, rerender } = render(<MarkRaceButton detail={{ ...detail, sport_type: 'Vélo' }} onSaved={vi.fn()} />)
    expect(container.textContent).toBe('')
    rerender(<MarkRaceButton detail={{ ...detail, race: { id: 'r', name: 'x', status: 'completed' } } as ActivityDetailResponse} onSaved={vi.fn()} />)
    expect(container.textContent).toBe('')
  })

  it('reconnaît route et trail', () => {
    expect(raceTypeOf('Course extérieure', 10, 40)).toBe('road')
    expect(raceTypeOf('Course extérieure', 20, 400)).toBe('trail')
  })
})
