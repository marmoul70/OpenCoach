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


  useEffect(() => {
    let cancelled = false

    async function loadWeather() {
      try {
        setLoading(true)
        setError(null)

        const latitude =
          profile.location.latitude

        const longitude =
          profile.location.longitude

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
              profile.location.name
              || 'Ma position',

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
    profile.location.latitude,
    profile.location.longitude,
    profile.location.name,
  ])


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
          <span
            className="
              h-8
              w-8
              animate-spin
              rounded-full
              border-[2.5px]
              border-slate-200
              border-t-emerald-500
              dark:border-white/[0.10]
              dark:border-t-emerald-400
            "
            aria-hidden="true"
          />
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
                text-slate-800
                dark:text-slate-100
              "
            >
              Météo indisponible
            </p>

            <p
              className="
                mt-1.5
                text-[10.5px]
                leading-relaxed
                text-slate-500
                dark:text-slate-400
              "
            >
              {error}
            </p>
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
      />
    </WeatherPageShell>
  )
}
