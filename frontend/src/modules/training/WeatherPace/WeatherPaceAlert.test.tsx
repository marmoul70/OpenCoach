import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { WeatherPaceAlert } from './WeatherPaceAlert'
import { dayWord } from './weatherPaceApi'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const proposed = {
  status: 'proposed', message: 'Jusqu’à 36 °C annoncés : vise 4:59 à 5:10/km.', temperature_c: 36, percent: 5.4,
  planned: ['4:39', '4:49'], adjusted: ['4:54', '5:05'], on_watch: true,
}

describe('WeatherPaceAlert', () => {
  it('propose d’alléger, puis permet de revenir à la séance prévue', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => new Response(JSON.stringify(
      init?.method === 'POST'
        ? { ...proposed, status: 'accepted', watch_message: 'Séance mise à jour sur ta montre.' }
        : proposed,
    )))
    vi.stubGlobal('fetch', fetchMock)
    render(<WeatherPaceAlert sessionId="s1" date="2027-07-02" />)
    expect(await screen.findByText(/36 °C : veux-tu que j’allège la séance/)).toBeTruthy()
    expect(screen.getByText('Elle est déjà sur ta montre : elle sera mise à jour.')).toBeTruthy()
    fireEvent.click(screen.getByText('Oui, alléger les allures'))
    expect(await screen.findByText('Séance allégée pour la chaleur')).toBeTruthy()
    expect(screen.getByText(/Travail à 4:54 à 5:05 \/km au lieu de 4:39 à 4:49 \/km/)).toBeTruthy()
    expect(screen.getByText('Séance mise à jour sur ta montre.')).toBeTruthy()
    expect(screen.getByText('Revenir à la séance prévue')).toBeTruthy()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/training-sessions/s1/weather-pace', expect.objectContaining({ body: JSON.stringify({ decision: 'accept' }) }))
  })

  it('nomme le jour', () => {
    const today = new Date(2027, 6, 1, 10)
    expect(dayWord('2027-07-01', today)).toBe('Aujourd’hui')
    expect(dayWord('2027-07-02', today)).toBe('Demain')
    expect(dayWord('2027-07-03', today)).toBe('Après-demain')
  })
})
