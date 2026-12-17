import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { RaceWeatherResponse } from '../raceWeatherApi'
import { RaceWeatherView } from './RaceWeatherView'

describe('RaceWeatherView', () => {
  afterEach(cleanup)

  it('annonce la date d’ouverture des prévisions', async () => {
    render(<RaceWeatherView data={{ status: 'too_early', days_until: 30, horizon_days: 16 } as RaceWeatherResponse} />)
    expect(await screen.findByText(/disponible 16 jours avant la course \(dans 15 jours\)/)).toBeTruthy()
  })

  it('montre la météo habituelle avant l’ouverture des prévisions', async () => {
    render(<RaceWeatherView data={{
      status: 'too_early', days_until: 60, horizon_days: 16,
      climate_lines: ['Début février, sur les 5 dernières années : 1 à 8 °C en moyenne.'],
    } as RaceWeatherResponse} />)
    expect(await screen.findByText('Météo habituelle à cette période')).toBeTruthy()
    expect(screen.getByText(/1 à 8 °C en moyenne/)).toBeTruthy()
  })

  it('affiche les prévisions et les consignes', async () => {
    render(<RaceWeatherView data={{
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
    } as RaceWeatherResponse} />)
    expect(await screen.findByText('Météo du jour J')).toBeTruthy()
    expect(screen.getByText('18 à 29 °C')).toBeTruthy()
    expect(screen.getByText(/950 ml par heure/)).toBeTruthy()
    expect(screen.getByText(/Au départ de la trace GPX/)).toBeTruthy()
  })

  it('dit quoi faire quand le lieu est introuvable', () => {
    render(<RaceWeatherView data={{ status: 'no_location', days_until: 30, horizon_days: 16 }} />)
    expect(screen.getByText(/précise le lieu de la course/)).toBeTruthy()
  })
})
