import { useEffect, useState } from 'react'
import { CloudSun } from 'lucide-react'

import {
  fetchActivityWeather,
  type ActivityWeatherResponse,
} from '../../../core/activities'
import { WeatherIcon } from '../../weather/components/WeatherIcon'
import { getWeatherDescription } from '../../weather/logic'

import { CARD, CARD_TITLE } from './styles'
import { formatTemperature, windDirection } from './weatherFormat'

/** Conditions pendant la sortie (Open-Meteo), chargées à part. */
export function ActivityWeatherCard({ activityId }: { activityId: string }) {
  const [data, setData] = useState<ActivityWeatherResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    fetchActivityWeather(activityId)
      .then(value => { if (active) setData(value) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Météo indisponible.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [activityId])

  const weather = data?.weather ?? null
  if (!loading && !error && !weather) return null

  return (
    <section className={CARD} aria-label="Météo pendant la sortie">
      <div className="flex items-center gap-2">
        <CloudSun className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <h2 className={CARD_TITLE}>Météo pendant la sortie</h2>
      </div>
      {loading && <p className="mt-3 text-sm text-[var(--oc-muted)]">Chargement de la météo…</p>}
      {error && <p className="mt-3 text-sm text-amber-600 dark:text-amber-300">{error}</p>}
      {weather && (
        <>
          <div className="mt-3 flex items-center gap-3">
            {weather.weather_code != null && <WeatherIcon weatherCode={weather.weather_code} size={36} />}
            <div>
              <p className="text-2xl font-bold tabular-nums text-[var(--oc-text)]">{formatTemperature(weather.temperature_c)}</p>
              <p className="text-xs text-[var(--oc-muted)]">
                {weather.weather_code != null ? getWeatherDescription(weather.weather_code).label : ''}
                {weather.apparent_temperature_c != null ? ` · ressenti ${formatTemperature(weather.apparent_temperature_c)}` : ''}
              </p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div><dt className="text-[var(--oc-muted-soft)]">Vent</dt><dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{weather.wind_speed_kmh != null ? `${Math.round(weather.wind_speed_kmh)} km/h ${windDirection(weather.wind_direction_deg) ?? ''}`.trim() : '—'}</dd></div>
            <div><dt className="text-[var(--oc-muted-soft)]">Humidité</dt><dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{weather.humidity_percent != null ? `${Math.round(weather.humidity_percent)} %` : '—'}</dd></div>
            <div><dt className="text-[var(--oc-muted-soft)]">Pluie</dt><dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{weather.precipitation_mm != null ? `${weather.precipitation_mm.toLocaleString('fr-FR')} mm` : '—'}</dd></div>
          </dl>
          {data?.location === 'profile' && (
            <p className="mt-2 text-[10px] text-[var(--oc-muted-soft)]">Sans trace GPS : météo de ta ville (profil).</p>
          )}
        </>
      )}
    </section>
  )
}
