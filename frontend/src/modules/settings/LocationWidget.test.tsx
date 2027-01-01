import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const updateAthleteProfile = vi.fn()
const searchCities = vi.fn()
vi.mock('../../core/profile', () => ({ updateAthleteProfile: (...args: unknown[]) => updateAthleteProfile(...args) }))
vi.mock('../weather/geocoding', () => ({ searchCities: (...args: unknown[]) => searchCities(...args) }))

import { LocationWidget } from './LocationWidget'

describe('LocationWidget', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('enregistre la ville choisie avec ses coordonnées, sans saisie manuelle', async () => {
    searchCities.mockResolvedValue([{ name: 'Montclair', region: 'Auvergne-Rhône-Alpes, France', latitude: 45.87, longitude: 3.04 }])
    updateAthleteProfile.mockResolvedValue({})
    render(<LocationWidget location={{ name: 'Lyoffans', latitude: 47.6, longitude: 6.6 }} />)

    expect(screen.getByText('Lyoffans')).toBeTruthy()
    expect(screen.queryByLabelText(/latitude/i)).toBeNull()
    fireEvent.change(screen.getByLabelText('Rechercher une ville'), { target: { value: 'Montclair' } })
    fireEvent.click(await screen.findByRole('button', { name: /Montclair/ }))

    await waitFor(() => expect(updateAthleteProfile).toHaveBeenCalled())
    const next = updateAthleteProfile.mock.calls[0][0]({ firstName: 'X', location: {} })
    expect(next.location).toEqual({ name: 'Montclair', latitude: 45.87, longitude: 3.04 })
    expect(await screen.findByText('Montclair enregistrée.')).toBeTruthy()
  })
})
