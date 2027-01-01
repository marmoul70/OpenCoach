import { fromServer, type ApiResponse } from '../../core/api/types'

export interface RaceWeather {
  temperature_c: number | null
  temperature_min_c: number | null
  temperature_max_c: number | null
  apparent_temperature_c: number | null
  humidity_percent: number | null
  precipitation_mm: number | null
  precipitation_probability: number | null
  wind_speed_kmh: number | null
  wind_direction_deg: number | null
  weather_code: number | null
  start_time: string
  end_time: string
}

export interface RaceWeatherResponse {
  status: 'ok' | 'too_early' | 'past' | 'no_location' | 'unavailable'
  days_until: number
  horizon_days: number
  location?: 'gpx' | 'location' | 'profile'
  start_time_known?: boolean
  weather?: RaceWeather
  advice?: string[]
  fluids_per_hour_ml?: number | null
  // Avant J-16 : météo habituelle de la période (5 dernières années).
  climate_lines?: string[]
  climate?: {
    temperature_min_c: number
    temperature_max_c: number
    rain_day_share: number | null
  }
}

export async function fetchRaceWeather(raceId: string): Promise<RaceWeatherResponse> {
  const response = await fetch(`/api/races/${raceId}/weather`)
  if (!response.ok) {
    let message = 'Prévisions indisponibles pour le moment.'
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // réponse sans JSON : message par défaut
    }
    throw new Error(message)
  }
  const body: ApiResponse<'/api/races/{race_id}/weather'> = await response.json()
  return fromServer<RaceWeatherResponse>(body)
}
