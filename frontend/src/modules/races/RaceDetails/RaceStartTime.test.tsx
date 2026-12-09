import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Race } from '../types'

const updateRace = vi.fn()
vi.mock('../raceStore', () => ({ useRaces: () => ({ updateRace }) }))

import { RaceStartTime } from './RaceStartTime'

const race = {
  id: 'race-1', name: 'Trail test', location: 'Volvic', date: '2027-02-06', type: 'trail',
  priority: 'primary', distanceKm: 12, status: 'planned', notes: '',
} as unknown as Race

describe('RaceStartTime', () => {
  afterEach(() => {
    cleanup()
    updateRace.mockReset()
  })

  it('enregistre l’heure de départ avec le reste de la course', async () => {
    updateRace.mockResolvedValue({ ...race, startTime: '07:30' })
    render(<RaceStartTime race={race} />)

    expect(screen.getByText(/supposent un départ à 8 h/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Heure de départ', { selector: 'input' }), { target: { value: '07:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(updateRace).toHaveBeenCalled())
    const [id, payload] = updateRace.mock.calls[0]
    expect(id).toBe('race-1')
    expect(payload).toMatchObject({ name: 'Trail test', distanceKm: 12, startTime: '07:30' })
    expect(await screen.findByText('Heure de départ enregistrée.')).toBeTruthy()
  })
})
