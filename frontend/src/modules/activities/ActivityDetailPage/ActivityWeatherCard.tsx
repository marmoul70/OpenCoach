import { CloudSun } from 'lucide-react'
import { WeatherIcon } from '../../weather/components/WeatherIcon'
import { getWeatherDescription } from '../../weather/logic'

import { CARD, CARD_TITLE } from './styles'
import { useActivityWeather, type ActivityWeatherState } from './useActivityWeather'
import { formatTemperature, windDirection } from './weatherFormat'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'

/** Carte autonome : charge sa météo. */
export function ActivityWeatherCard({ activityId }: { activityId: string }) {
  return <ActivityWeatherView state={useActivityWeather(activityId)} />
}

/** Conditions pendant la sortie ; `bare` : sans cadre ni titre, dans un panneau. */
export function ActivityWeatherView({ state, bare = false }: { state: ActivityWeatherState, bare?: boolean }) {
  const { data, error, loading } = state
  const weather = data?.weather ?? null
  if (!loading && !error && !weather) return null

  return (
    <section className={bare ? '' : CARD} aria-label="Météo pendant la sortie">
      {!bare && (
        <div className="flex items-center gap-2">
          <CloudSun className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
          <h2 className={CARD_TITLE}>Météo pendant la sortie</h2>
        </div>
      )}
      {loading && <LoadingLines className="mt-3" lines={2} label="Chargement de la météo…" />}
      {error && <ErrorText className="mt-3">{error}</ErrorText>}
      {weather && (
        <>
          <div className="mt-3 flex items-center gap-3">
            {weather.weather_code != null && <WeatherIcon weatherCode={weather.weather_code} size={36} />}
            <div>
              <p className="text-2xl font-bold tabular-nums text-[var(--oc-text)]">{formatTemperature(weather.temperature_c)}</p>
              <p className="text-[13px] text-[var(--oc-muted)]">
                {weather.weather_code != null ? getWeatherDescription(weather.weather_code).label : ''}
                {weather.apparent_temperature_c != null ? ` · ressenti ${formatTemperature(weather.apparent_temperature_c)}` : ''}
              </p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
            <div><dt className="text-[var(--oc-muted-soft)]">Vent</dt><dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{weather.wind_speed_kmh != null ? `${Math.round(weather.wind_speed_kmh)} km/h ${windDirection(weather.wind_direction_deg) ?? ''}`.trim() : '—'}</dd></div>
            <div><dt className="text-[var(--oc-muted-soft)]">Humidité</dt><dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{weather.humidity_percent != null ? `${Math.round(weather.humidity_percent)} %` : '—'}</dd></div>
            <div><dt className="text-[var(--oc-muted-soft)]">Pluie</dt><dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{weather.precipitation_mm != null ? `${weather.precipitation_mm.toLocaleString('fr-FR')} mm` : '—'}</dd></div>
          </dl>
          {data?.location === 'profile' && (
            <p className="mt-2 text-[13px] text-[var(--oc-muted-soft)]">Sans trace GPS : météo de ta ville (profil).</p>
          )}
        </>
      )}
    </section>
  )
}
