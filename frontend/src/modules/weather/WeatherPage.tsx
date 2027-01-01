import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  AlertTriangle,
} from 'lucide-react'

import { useWeatherPlace } from './weatherPlace'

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
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonTiles } from '../../components/feedback/Skeletons'
import { isRemembered, useRemembered } from '../../core/cache/remembered'


export function WeatherPage() {
  const place = useWeatherPlace()

  const [weather, setWeather] = useRemembered<WeatherData | null>(`weather:${place.latitude ?? ''},${place.longitude ?? ''}`, null)

  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered(`weather:${place.latitude ?? ''},${place.longitude ?? ''}`)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  const profileName =
    place.name
    || 'Ma position'


  useEffect(() => {
    let cancelled = false

    async function loadWeather() {
      if (!place.ready) return
      try {
        setLoading(true)
        setError(null)

        const latitude =
          place.latitude

        const longitude =
          place.longitude

        if (
          latitude == null
          || longitude == null
        ) {
          throw new Error(
            'Renseigne ton domicile dans le Profil perso, ou choisis ta ville dans Réglages → Localisation.',
          )
        }

        const data =
          await getWeather({
            name:
              profileName,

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
    place.ready,
    place.latitude,
    place.longitude,
    profileName,
    setWeather,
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
        <SkeletonBlocks label="Chargement de la météo">
          <SkeletonHero block="h-24" />
          <SkeletonTiles count={6} className="grid-cols-3 lg:grid-cols-6" tile="h-24" />
          <SkeletonCard lines={3} />
        </SkeletonBlocks>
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

            <a
              href="/settings"
              className="mt-4 inline-flex rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white"
            >
              Choisir ma ville
            </a>
          </div>
        </div>
      </WeatherPageShell>
    )
  }


  return (
    <WeatherPageShell>
      <WeatherContent
        fromHome={place.home}
        weather={weather}
        alerts={alerts}
      />
    </WeatherPageShell>
  )
}
