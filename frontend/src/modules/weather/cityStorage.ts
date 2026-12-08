/**
 * Ville choisie dans l'onglet Météo, mémorisée sur l'appareil.
 * Sans ville choisie, la météo suit la localisation du profil.
 */

import type {
  WeatherLocation,
} from './types'


const SELECTED_KEY = 'opencoach.weather.city'
const RECENT_KEY = 'opencoach.weather.recentCities'
const MAX_RECENT = 5


export interface WeatherCity extends WeatherLocation {
  name: string
  region?: string
}


function isCity(value: unknown): value is WeatherCity {
  if (!value || typeof value !== 'object') {
    return false
  }

  const city = value as Record<string, unknown>

  return (
    typeof city.name === 'string'
    && typeof city.latitude === 'number'
    && typeof city.longitude === 'number'
  )
}


function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}


function write(key: string, value: unknown) {
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, JSON.stringify(value))
    }
  } catch {
    // Stockage indisponible (navigation privée) : le choix reste en mémoire.
  }
}


export function sameCity(a: WeatherLocation, b: WeatherLocation): boolean {
  return (
    Math.abs(a.latitude - b.latitude) < 0.01
    && Math.abs(a.longitude - b.longitude) < 0.01
  )
}


export function loadSelectedCity(): WeatherCity | null {
  const value = read(SELECTED_KEY)
  return isCity(value) ? value : null
}


export function loadRecentCities(): WeatherCity[] {
  const value = read(RECENT_KEY)
  return Array.isArray(value) ? value.filter(isCity).slice(0, MAX_RECENT) : []
}


/** Enregistre la ville choisie (null = retour au profil). */
export function saveSelectedCity(city: WeatherCity | null) {
  write(SELECTED_KEY, city)

  if (city) {
    const recent = [
      city,
      ...loadRecentCities().filter(item => !sameCity(item, city)),
    ].slice(0, MAX_RECENT)
    write(RECENT_KEY, recent)
  }
}
