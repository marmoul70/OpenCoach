import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceWeatherSection } from './RaceWeatherSection'

function respond(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: async () => body })
}

describe('RaceWeatherSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('annonce la date d’ouverture des prévisions', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond({ status: 'too_early', days_until: 30, horizon_days: 16 })))
    render(<RaceWeatherSection raceId="race-1" />)
    expect(await screen.findByText(/disponible 16 jours avant la course \(dans 15 jours\)/)).toBeTruthy()
  })

  it('montre la météo habituelle avant l’ouverture des prévisions', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond({
      status: 'too_early', days_until: 60, horizon_days: 16,
      climate_lines: ['Début février, sur les 5 dernières années : 1 à 8 °C en moyenne.'],
    })))
    render(<RaceWeatherSection raceId="race-1" />)
    expect(await screen.findByText('Météo habituelle à cette période')).toBeTruthy()
    expect(screen.getByText(/1 à 8 °C en moyenne/)).toBeTruthy()
  })

  it('affiche les prévisions et les consignes', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond({
      status: 'ok',
      days_until: 5,
      horizon_days: 16,
      location: 'gpx',
      weather: {
        temperature_c: 24, temperature_min_c: 18, temperature_max_c: 29, apparent_temperature_c: 26,
        humidity_percent: 70, precipitation_mm: 0, precipitation_probability: 10,
        wind_speed_kmh: 12, wind_direction_deg: 270, weather_code: 1, start_time: '08:00', end_time: '14:55',
      },
      advice: ['Chaleur jusqu’à 29 °C : vise environ 950 ml par heure.'],
      fluids_per_hour_ml: 950,
    })))
    render(<RaceWeatherSection raceId="race-1" />)
    expect(await screen.findByText('Météo du jour J')).toBeTruthy()
    expect(screen.getByText('18 à 29 °C')).toBeTruthy()
    expect(screen.getByText(/950 ml par heure/)).toBeTruthy()
    expect(screen.getByText(/Au départ de la trace GPX/)).toBeTruthy()
  })

  it('ne montre rien pour une course passée', async () => {
    const fetchMock = vi.fn(() => respond({ status: 'past', days_until: -3, horizon_days: 16 }))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<RaceWeatherSection raceId="race-1" />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
