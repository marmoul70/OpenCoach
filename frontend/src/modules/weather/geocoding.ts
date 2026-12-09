/**
 * Recherche de villes par leur nom (géocodage Open-Meteo, sans clé).
 */

import type {
  WeatherLocation,
} from './types'


export interface WeatherCity extends WeatherLocation {
  name: string
  region?: string
}


const GEOCODING_URL =
  'https://geocoding-api.open-meteo.com/v1/search'


interface GeocodingResult {
  name: string
  latitude: number
  longitude: number
  admin1?: string
  country?: string
}


export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<WeatherCity[]> {
  const name = query.trim()

  if (name.length < 2) {
    return []
  }

  const url = new URL(GEOCODING_URL)
  url.searchParams.set('name', name)
  url.searchParams.set('count', '8')
  url.searchParams.set('language', 'fr')
  url.searchParams.set('format', 'json')

  const response = await fetch(url, { signal })

  if (!response.ok) {
    throw new Error(`Erreur de recherche : HTTP ${response.status}`)
  }

  const data = await response.json() as { results?: GeocodingResult[] }

  return (data.results ?? []).map(result => ({
    name: result.name,
    region: [result.admin1, result.country].filter(Boolean).join(', ') || undefined,
    latitude: result.latitude,
    longitude: result.longitude,
  }))
}
