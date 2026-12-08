import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { loadRecentCities, loadSelectedCity, saveSelectedCity } from '../cityStorage'
import { CitySelector } from './CitySelector'

const lyon = { name: 'Lyon', region: 'Auvergne-Rhône-Alpes, France', latitude: 45.75, longitude: 4.85 }

describe('CitySelector', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ name: 'Lyon', admin1: 'Auvergne-Rhône-Alpes', country: 'France', latitude: 45.75, longitude: 4.85 }],
      }),
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('cherche une ville et la renvoie', async () => {
    const onSelect = vi.fn()
    render(
      <CitySelector currentName="Vesoul" selected={null} profileName="Vesoul" recent={[]} onSelect={onSelect} />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Vesoul/ }))
    fireEvent.change(screen.getByLabelText('Rechercher une ville'), { target: { value: 'Lyo' } })

    fireEvent.click(await screen.findByText('Lyon', {}, { timeout: 2000 }))

    expect(onSelect).toHaveBeenCalledWith(lyon)
    const url = String(vi.mocked(fetch).mock.calls[0][0])
    expect(url).toContain('geocoding-api.open-meteo.com')
    expect(url).toContain('name=Lyo')
  })

  it('revient à la position du profil', () => {
    const onSelect = vi.fn()
    render(
      <CitySelector currentName="Lyon" selected={lyon} profileName="Vesoul" recent={[lyon]} onSelect={onSelect} />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Lyon/ }))
    expect(screen.getByText('Récentes')).toBeTruthy()
    fireEvent.click(screen.getByText('Vesoul'))

    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('mémorise la ville et les villes récentes', async () => {
    saveSelectedCity(lyon)
    saveSelectedCity({ name: 'Volvic', latitude: 45.87, longitude: 3.04 })
    saveSelectedCity(lyon)

    expect(loadSelectedCity()?.name).toBe('Lyon')
    expect(loadRecentCities().map(city => city.name)).toEqual(['Lyon', 'Volvic'])

    saveSelectedCity(null)
    await waitFor(() => expect(loadSelectedCity()).toBeNull())
    expect(loadRecentCities()).toHaveLength(2)
  })
})
