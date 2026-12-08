import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  AlertTriangle,
} from 'lucide-react'

import {
  useAthleteProfile,
} from '../../core/profile'

import {
  getWeather,
} from './api'

import {
  getWeatherAlerts,
  isAlertRelevant,
} from './alerts'

import type {
  WeatherData,
} from './types'

import {
  loadRecentCities,
  loadSelectedCity,
  saveSelectedCity,
  type WeatherCity,
} from './cityStorage'

import {
  CitySelector,
} from './WeatherPage/CitySelector'

import {
  WeatherPageShell,
} from './WeatherPage/parts'

import {
  WeatherContent,
} from './WeatherPage/WeatherContent'


export function WeatherPage() {
  const profile =
    useAthleteProfile()

  const [
    weather,
    setWeather,
  ] = useState<WeatherData | null>(
    null,
  )

  const [
    loading,
    setLoading,
  ] = useState(true)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  // Ville choisie sur cet appareil ; null = position du profil.
  const [
    city,
    setCity,
  ] = useState<WeatherCity | null>(
    loadSelectedCity,
  )

  const [
    recentCities,
    setRecentCities,
  ] = useState<WeatherCity[]>(
    loadRecentCities,
  )

  const profileName =
    profile.location.name
    || 'Ma position'

  function selectCity(
    next: WeatherCity | null,
  ) {
    saveSelectedCity(next)
    setCity(next)
    setRecentCities(loadRecentCities())
  }


  useEffect(() => {
    let cancelled = false

    async function loadWeather() {
      try {
        setLoading(true)
        setError(null)

        const latitude =
          city?.latitude
          ?? profile.location.latitude

        const longitude =
          city?.longitude
          ?? profile.location.longitude

        if (
          latitude == null
          || longitude == null
        ) {
          throw new Error(
            'La localisation du profil est incomplète.',
          )
        }

        const data =
          await getWeather({
            name:
              city?.name
              ?? profileName,

            latitude,
            longitude,
          })

        if (!cancelled) {
          setWeather(
            data,
          )
        }
      } catch (reason) {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : (
                  'Impossible de charger '
                  + 'les données météo.'
                ),
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(
            false,
          )
        }
      }
    }

    void loadWeather()

    return () => {
      cancelled = true
    }
  }, [
    city,
    profile.location.latitude,
    profile.location.longitude,
    profileName,
  ])


  const citySelector = (
    <CitySelector
      currentName={
        city?.name
        ?? profileName
      }
      selected={city}
      profileName={profileName}
      recent={recentCities}
      onSelect={selectCity}
    />
  )


  const alerts =
    useMemo(
      () => (
        weather
          ? getWeatherAlerts(
              weather,
            ).filter(
              isAlertRelevant,
            )
          : []
      ),
      [
        weather,
      ],
    )


  if (loading) {
    return (
      <WeatherPageShell>
        <div
          className="
            flex
            min-h-[420px]
            items-center
            justify-center
          "
        >
          <LoadingBar />
        </div>
      </WeatherPageShell>
    )
  }


  if (
    error
    || !weather
  ) {
    return (
      <WeatherPageShell>
        <div
          className="
            flex
            min-h-[380px]
            items-center
            justify-center
          "
        >
          <div
            className="
              max-w-md
              rounded-[14px]
              border
              border-rose-500/15
              bg-rose-500/[0.04]
              p-5
              text-center
              dark:border-rose-400/15
              dark:bg-rose-400/[0.04]
            "
          >
            <AlertTriangle
              className="
                mx-auto
                h-6
                w-6
                text-rose-500
                dark:text-rose-400
              "
            />

            <p
              className="
                mt-3
                text-[13px]
                font-semibold
                text-[var(--oc-text)]
               
              "
            >
              Météo indisponible
            </p>

            <p
              className="
                mt-1.5
                text-[13px]
                leading-relaxed
                text-[var(--oc-muted)]
               
              "
            >
              {error}
            </p>

            <div className="mt-4 flex justify-center">
              {citySelector}
            </div>
          </div>
        </div>
      </WeatherPageShell>
    )
  }


  return (
    <WeatherPageShell>
      <WeatherContent
        weather={weather}
        alerts={alerts}
        locationControl={citySelector}
      />
    </WeatherPageShell>
  )
}
