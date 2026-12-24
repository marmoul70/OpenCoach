/**
 * Lieu de la météo : le domicile s'il est renseigné (Profil perso), sinon la
 * ville choisie dans Réglages → Localisation. Même règle que le serveur
 * (`weather_position`) : briefing, rappel de la veille, « Pour toi ».
 */

import { useMemo } from 'react'

import { useHomeLoaded, useHomePlace, type HomePlace } from '../../core/map/homePlace'
import { useAthleteProfile } from '../../core/profile'

export interface WeatherPlace {
  name: string
  latitude: number | null | undefined
  longitude: number | null | undefined
  home: boolean
  /** Faux tant que le domicile n'est pas lu. */
  ready: boolean
}

/** Commune lue dans une adresse IGN (« 10 Rue de la Paix 75002 Paris » → « Paris »). */
export function homeTown(address: string): string | null {
  const match = address.match(/\b\d{5}\s+(.+)$/)
  return match ? match[1].trim() : null
}

export function weatherPlace(home: HomePlace | null, city: { name?: string | null, latitude?: number | null, longitude?: number | null }): WeatherPlace {
  if (home) {
    const town = homeTown(home.address)
    return { name: town ? `Domicile · ${town}` : 'Domicile', latitude: home.latitude, longitude: home.longitude, home: true, ready: true }
  }
  return { name: city.name ?? '', latitude: city.latitude, longitude: city.longitude, home: false, ready: true }
}

export function useWeatherPlace(): WeatherPlace {
  const home = useHomePlace()
  const loaded = useHomeLoaded()
  const { location } = useAthleteProfile()
  // Tant que le domicile n'est pas lu, pas de lieu : une seule lecture de la météo, au bon endroit.
  return useMemo(() => (loaded ? weatherPlace(home, location) : { name: '', latitude: null, longitude: null, home: false, ready: false }), [loaded, home, location])
}
