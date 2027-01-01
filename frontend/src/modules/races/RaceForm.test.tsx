import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const addRace = vi.fn()
const updateRace = vi.fn()
const uploadRaceCourse = vi.fn()
const toast = vi.fn()
vi.mock('./raceStore', () => ({ useRaces: () => ({ addRace, updateRace }) }))
vi.mock('./raceCourseApi', () => ({ uploadRaceCourse: (...args: unknown[]) => uploadRaceCourse(...args) }))
vi.mock('../../components/ui/ToastProvider', () => ({ useToast: () => ({ toast }) }))

import { RaceForm } from './RaceForm'
import type { Race } from './types'

function fill(container: HTMLElement) {
  const inputs = container.ownerDocument.querySelectorAll('input')
  const byType = (type: string) => Array.from(inputs).filter(input => input.type === type)
  fireEvent.change(screen.getByPlaceholderText('Trail des Cimes'), { target: { value: 'Trail des Monts' } })
  fireEvent.change(byType('date')[0], { target: { value: '2027-06-05' } })
  fireEvent.change(screen.getByLabelText('Heure de départ'), { target: { value: '07:30' } })
  return byType
}

describe('RaceForm', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('crée la course avec son heure de départ puis importe la trace GPX', async () => {
    addRace.mockResolvedValue({ id: 'race-9', planningWarning: null })
    uploadRaceCourse.mockResolvedValue({})
    const onClose = vi.fn()
    const { container } = render(<RaceForm open onClose={onClose} />)

    fill(container)
    fireEvent.change(screen.getByLabelText('Lieu'), { target: { value: 'Montclair' } })
    fireEvent.change(screen.getByLabelText('Distance'), { target: { value: '21,1' } })
    fireEvent.change(screen.getByLabelText('Objectif de temps, heures'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Objectif de temps, minutes'), { target: { value: '15' } })
    const gpx = new File(['<gpx/>'], 'monts.gpx', { type: 'application/gpx+xml' })
    fireEvent.change(screen.getByLabelText('Trace GPX'), { target: { files: [gpx] } })
    fireEvent.click(screen.getByRole('button', { name: /Ajouter la course/ }))

    await waitFor(() => expect(uploadRaceCourse).toHaveBeenCalledWith('race-9', gpx))
    expect(addRace.mock.calls[0][0]).toMatchObject({ name: 'Trail des Monts', startTime: '07:30', distanceKm: 21.1, targetTimeMinutes: 135 })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('modifie une course sans toucher à son statut ni à ses notes', async () => {
    updateRace.mockResolvedValue({})
    const onClose = vi.fn()
    const race: Race = {
      id: 'race-1', name: 'Trail test', location: 'Valombre', date: '2027-02-06', type: 'trail', priority: 'primary',
      distanceKm: 12, elevationGainM: 400, status: 'planned', notes: 'Dossard à retirer', actualResult: { source: 'none' },
    }
    render(<RaceForm open race={race} onClose={onClose} />)

    expect(screen.queryByLabelText('Trace GPX')).toBeNull()
    fireEvent.change(screen.getByLabelText('Heure de départ'), { target: { value: '07:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(updateRace).toHaveBeenCalledWith('race-1', expect.objectContaining({
      name: 'Trail test', priority: 'primary', distanceKm: 12, elevationGainM: 400, startTime: '07:30', status: 'planned', notes: 'Dossard à retirer',
    }))
    expect(addRace).not.toHaveBeenCalled()
  })

  it('demande comment courir une course de préparation, pas l’objectif', async () => {
    updateRace.mockResolvedValue({})
    const race: Race = {
      id: 'race-2', name: 'Trail test', location: 'Valombre', date: '2027-02-06', type: 'trail', priority: 'training',
      distanceKm: 30, status: 'planned', notes: '', actualResult: { source: 'none' },
    }
    render(<RaceForm open race={race} onClose={vi.fn()} />)

    fireEvent.change(screen.getByLabelText('Comment tu la cours ?'), { target: { value: 'training' } })
    expect(screen.getByText(/deux jours faciles avant et après/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(updateRace).toHaveBeenCalled())
    expect(updateRace.mock.calls[0][1]).toMatchObject({ priority: 'training', raceRole: 'training' })

    fireEvent.click(screen.getByRole('button', { name: /Objectif principal/ }))
    expect(screen.queryByLabelText('Comment tu la cours ?')).toBeNull()
  })
})
