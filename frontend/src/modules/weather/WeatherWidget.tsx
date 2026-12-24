import {
  useEffect,
  useState,
} from 'react'

import {
  AlertTriangle,
  CloudSun,
  Droplets,
  Wind,
} from 'lucide-react'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import { useWeatherPlace } from './weatherPlace'

import {
  getWeather,
} from './api'

import { isNotificationKindEnabled } from '../notifications/notificationPreferencesApi'

import {
  getWeatherAlerts,
  isAlertRelevant,
  weatherAlertDigest,
} from './alerts'

import type {
  WeatherAlertSeverity,
} from './alerts'

import {
  getWeatherDescription,
} from './logic'

import type {
  WeatherData,
} from './types'

import {
  WeatherIcon,
} from './components/WeatherIcon'


interface WeatherWidgetProps {
  onClick: () => void
  compact?: boolean
}


export function WeatherWidget({
  onClick,
  compact = false,
}: WeatherWidgetProps) {
  const {
    toast,
  } = useToast()

  const weatherLocation = useWeatherPlace()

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
  ] = useState(false)


  const [noPlace, setNoPlace] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadWeather() {
      if (!weatherLocation.ready) return
      try {
        setLoading(true)
        setError(false)

        if (
          weatherLocation.latitude == null
          || weatherLocation.longitude == null
        ) {
          // Ni domicile ni ville : rien d'indisponible, un réglage à faire.
          if (!cancelled) {
            setNoPlace(true)
            setWeather(null)
          }
          return
        }
        if (!cancelled) setNoPlace(false)

        const data =
          await getWeather({
            name:
              weatherLocation.name
              || 'Ma position',

            latitude:
              weatherLocation.latitude,

            longitude:
              weatherLocation.longitude,
          })

        if (!cancelled) {
          setWeather(
            data,
          )
        }
      } catch {
        if (!cancelled) {
          setError(
            true,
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
    weatherLocation.name,
    weatherLocation.ready,
    weatherLocation.latitude,
    weatherLocation.longitude,
  ])


  useEffect(() => {
    if (!weather) {
      return
    }

    const today =
      weather.current.time.slice(
        0,
        10,
      )

    const alerts =
      getWeatherAlerts(
        weather,
      ).filter(
        (alert) => (
          alert.time?.slice(
            0,
            10,
          ) === today
        ),
      )

    // Une seule notification par jour regroupant toutes les alertes ;
    // une nouvelle n'apparaît que si la liste des vigilances change.
    const digest = weatherAlertDigest(alerts)
    if (digest) {
      const key = `opencoach:weather-digest:${today}:${digest.signature}`
      let alreadyNotified = false
      try {
        alreadyNotified = window.localStorage.getItem(key) !== null
        if (!alreadyNotified) window.localStorage.setItem(key, new Date().toISOString())
      } catch {
        // Stockage indisponible : la notification reste possible.
      }
      if (!alreadyNotified) {
        // L'athlète peut couper les alertes météo (Réglages → Notifications).
        void isNotificationKindEnabled('weather_alerts').then(enabled => {
          if (!enabled) return
          toast({
            type: mapAlertSeverityToToastType(digest.severity),
            title: digest.title,
            message: digest.message,
            duration: digest.severity === 'danger' ? null : 8000,
          })
        })
      }
    }
  }, [
    weather,
    toast,
  ])


  if (loading) {
    if (compact) {
      return (
        <div
          className="
            flex
            h-14
            items-center
            justify-end
            px-3
          "
        >
          <span
            className="
              h-4
              w-4
              animate-spin
              rounded-full
              border-2
              border-[var(--oc-border)]
              border-t-[var(--oc-accent)]
             
              dark:border-t-[var(--oc-accent)]
            "
          />
        </div>
      )
    }

    return (
      <div
        className="
          flex
          min-h-36
          w-full
          items-center
          justify-center
          rounded-[14px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
         
         
        "
      >
        <span
          className="
            h-6
            w-6
            animate-spin
            rounded-full
            border-[2.5px]
            border-[var(--oc-border)]
            border-t-[var(--oc-accent)]
           
            dark:border-t-[var(--oc-accent)]
          "
        />
      </div>
    )
  }


  if (noPlace) {
    const chooseCity = () => {
      window.history.pushState(null, '', '/settings?section=location')
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
    return (
      <button
        type="button"
        onClick={chooseCity}
        className={compact
          ? 'inline-flex items-center gap-2 rounded-[9px] px-2.5 py-2 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:bg-[var(--oc-accent-soft)]'
          : 'w-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-accent)]'}
      >
        {compact ? (
          <>
            <CloudSun className="h-4 w-4" aria-hidden="true" />
            Choisir ta ville
          </>
        ) : (
          <>
            <p className="text-[13px] font-semibold text-[var(--oc-muted)]">Météo</p>
            <p className="mt-1 text-[15px] font-semibold text-[var(--oc-text)]">Choisis ta ville ou ton domicile</p>
            <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">Réglages → Localisation, ou ton domicile dans le profil perso.</p>
          </>
        )}
      </button>
    )
  }

  if (
    error
    || !weather
  ) {
    if (compact) {
      return (
        <button
          type="button"
          onClick={onClick}
          className="
            inline-flex
            items-center
            gap-2
            rounded-[9px]
            px-2.5
            py-2
            text-[13px]
            text-rose-500
            transition
            hover:bg-rose-500/[0.05]
            dark:text-rose-400
          "
        >
          <CloudSun
            className="h-4 w-4"
          />

          Météo indisponible
        </button>
      )
    }

    return (
      <button
        type="button"
        onClick={onClick}
        className="
          w-full
          rounded-[14px]
          border
          border-rose-500/15
          bg-[var(--oc-surface)]
          p-4
          text-left
          transition
          hover:border-rose-500/25
          dark:border-rose-400/15
         
        "
      >
        <p
          className="
            text-[13px]
            font-bold
                                    text-rose-500
            dark:text-rose-400
          "
        >
          Météo
        </p>

        <p
          className="
            mt-1
            text-[13px]
            font-semibold
            text-[var(--oc-text)]
           
          "
        >
          Données indisponibles
        </p>
      </button>
    )
  }


  const description =
    getWeatherDescription(
      weather.current.weatherCode,
    )

  const relevantAlerts =
    getWeatherAlerts(
      weather,
    ).filter(
      isAlertRelevant,
    )

  const alertSeverity =
    getHighestAlertSeverity(
      relevantAlerts.map(
        (alert) => (
          alert.severity
        ),
      ),
    )

  const today =
    weather.daily[0]


  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="
          group
          inline-flex
          items-center
          gap-2.5
          rounded-[10px]
          px-2.5
          py-1.5
          transition
        "
      >
        <div className="text-right">
          <p
            className="
              text-[15px]
              font-semibold
              text-[var(--oc-text)]
             
            "
          >
            {Math.round(
              weather.current.temperature,
            )}
            °
          </p>

          <p
            className="
              mt-0.5
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            {description.label}
          </p>
        </div>

        <WeatherIcon
          weatherCode={
            weather.current.weatherCode
          }
          size={29}
        />
      </button>
    )
  }


  return (
    <button
      type="button"
      onClick={onClick}
      className="
        group
        min-h-[82px]
        w-full
        flex-1
        rounded-[13px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        px-4
        py-3.5
        text-left
        shadow-[0_1px_2px_rgba(15,23,42,0.02)]
        transition
        hover:border-[var(--oc-border-strong)]
        
       
       
        dark:shadow-none
       
        
      "
      aria-label="Ouvrir la météo"
    >
      <div
        className="
          flex
          h-full
          items-center
          gap-3.5
        "
      >
        <div
          className="
            flex
            h-11
            w-11
            shrink-0
            items-center
            justify-center
            rounded-[10px]
            bg-[var(--oc-surface-muted)]
           
          "
        >
          <WeatherIcon
            weatherCode={
              weather.current.weatherCode
            }
            size={33}
            className="
              transition-transform
              group-hover:scale-105
            "
          />
        </div>


        <div className="min-w-0 flex-1">
          <div
            className="
              flex
              items-center
              gap-2
            "
          >
            <span
              className="
                text-[22px]
                font-semibold
                leading-none
                tracking-[-0.035em]
                text-[var(--oc-text)]
               
              "
            >
              {Math.round(
                weather.current.temperature,
              )}
              °
            </span>

            <span
              className="
                min-w-0
                truncate
                text-[13px]
                font-medium
                text-[var(--oc-muted)]
               
              "
            >
              {description.label}
            </span>

            {alertSeverity && (
              <AlertTriangle
                className={[
                  'ml-auto h-3.5 w-3.5 shrink-0',
                  getAlertIndicatorClass(
                    alertSeverity,
                  ),
                ].join(' ')}
              />
            )}
          </div>


          <div
            className="
              mt-1.5
              flex
              flex-wrap
              items-center
              gap-x-3
              gap-y-1
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            <span
              className="
                inline-flex
                items-center
                gap-1
              "
            >
              <Droplets
                className="
                  h-3
                  w-3
                  text-sky-500
                "
                strokeWidth={1.8}
              />

              {
                today
                  ? `${Math.round(
                      today.precipitationProbabilityMax,
                    )}%`
                  : '—'
              }
            </span>

            <span
              className="
                inline-flex
                items-center
                gap-1
              "
            >
              <Wind
                className="
                  h-3
                  w-3
                  text-[var(--oc-muted)]
                "
                strokeWidth={1.8}
              />

              {Math.round(
                weather.current.windSpeed,
              )}
              {' '}km/h
            </span>

            {today && (
              <span
                className="
                  text-[var(--oc-muted)]
                 
                "
              >
                {Math.round(
                  today.temperatureMin,
                )}
                ° /{' '}
                {Math.round(
                  today.temperatureMax,
                )}
                °
              </span>
            )}
          </div>
        </div>


        <span
          className="
            shrink-0
            text-[16px]
            text-[var(--oc-muted-soft)]
            transition
            group-hover:translate-x-0.5
            group-hover:text-[var(--oc-muted)]
           
           
          "
          aria-hidden="true"
        >
          →
        </span>
      </div>
    </button>
  )
}



function getHighestAlertSeverity(
  severities: WeatherAlertSeverity[],
): WeatherAlertSeverity | null {
  if (
    severities.includes(
      'danger',
    )
  ) {
    return 'danger'
  }

  if (
    severities.includes(
      'warning',
    )
  ) {
    return 'warning'
  }

  if (
    severities.includes(
      'info',
    )
  ) {
    return 'info'
  }

  return null
}


function getAlertIndicatorClass(
  severity: WeatherAlertSeverity,
): string {
  if (severity === 'danger') {
    return 'text-rose-500 dark:text-rose-400'
  }

  if (severity === 'warning') {
    return 'text-amber-500 dark:text-amber-400'
  }

  return 'text-sky-500 dark:text-sky-400'
}


function mapAlertSeverityToToastType(
  severity: WeatherAlertSeverity,
): 'info' | 'warning' | 'error' {
  if (
    severity === 'danger'
  ) {
    return 'error'
  }

  return severity
}


