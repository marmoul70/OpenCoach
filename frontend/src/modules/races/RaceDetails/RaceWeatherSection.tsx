import { useEffect, useState } from 'react'

import { CloudSun } from 'lucide-react'

import { formatTemperature, windDirection } from '../../activities/ActivityDetailPage/weatherFormat'
import { WeatherIcon } from '../../weather/components/WeatherIcon'
import { getWeatherDescription } from '../../weather/logic'

import { fetchRaceWeather, type RaceWeatherResponse } from '../raceWeatherApi'

const LOCATION_NOTES: Record<string, string> = {
  gpx: 'Au départ de la trace GPX.',
  location: 'D’après le lieu de la course.',
  profile: 'Lieu de la course introuvable : météo de ta ville (profil).',
}

/** Météo prévue le jour J (à partir de J-16) et consignes associées. */
export function RaceWeatherSection({ raceId, startTime }: { raceId: string, startTime?: string }) {
  const [data, setData] = useState<RaceWeatherResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // Nouvelle trace GPX : le point de départ peut changer.
    const refresh = () => setVersion(value => value + 1)
    window.addEventListener('opencoach:race-course-updated', refresh)
    return () => window.removeEventListener('opencoach:race-course-updated', refresh)
  }, [])

  useEffect(() => {
    let active = true
    setError(null)
    fetchRaceWeather(raceId)
      .then(value => { if (active) setData(value) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Prévisions indisponibles.') })
    return () => { active = false }
  }, [raceId, version, startTime])

  if (error) {
    return (
      <section aria-label="Météo du jour J" className="rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <p className="text-[13px] text-[var(--oc-muted)]">{error}</p>
      </section>
    )
  }
  if (!data || data.status === 'past' || data.status === 'no_location') return null

  if (data.status === 'too_early' && data.climate_lines && data.climate_lines.length > 0) {
    return (
      <section aria-label="Météo habituelle" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <div className="flex items-center gap-2">
          <CloudSun className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          <h3 className="text-[15px] font-semibold text-[var(--oc-text)]">Météo habituelle à cette période</h3>
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-[var(--oc-text-secondary)]">
          {data.climate_lines.map(line => <li key={line}>{line}</li>)}
        </ul>
      </section>
    )
  }

  if (data.status !== 'ok' || !data.weather) {
    const daysLeft = data.days_until - data.horizon_days + 1
    return (
      <section aria-label="Météo du jour J" className="flex items-center gap-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3">
        <CloudSun className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
        <p className="text-[13px] text-[var(--oc-muted)]">
          {data.status === 'too_early'
            ? `Météo du jour J disponible ${data.horizon_days} jours avant la course (dans ${daysLeft} jour${daysLeft > 1 ? 's' : ''}).`
            : 'Prévisions pas encore disponibles pour ce jour.'}
        </p>
      </section>
    )
  }

  const weather = data.weather
  const figures = [
    ['Températures', weather.temperature_min_c != null && weather.temperature_max_c != null
      ? `${Math.round(weather.temperature_min_c)} à ${Math.round(weather.temperature_max_c)} °C`
      : '—'],
    ['Vent', weather.wind_speed_kmh != null
      ? `${Math.round(weather.wind_speed_kmh)} km/h ${windDirection(weather.wind_direction_deg) ?? ''}`.trim()
      : '—'],
    ['Pluie', weather.precipitation_probability != null
      ? `${Math.round(weather.precipitation_probability)} %`
      : weather.precipitation_mm != null ? `${weather.precipitation_mm.toLocaleString('fr-FR')} mm` : '—'],
  ]

  return (
    <section aria-label="Météo du jour J" className="space-y-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-center gap-2 font-bold text-[var(--oc-text)]">
        <CloudSun className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        Météo du jour J
        <span className="ml-auto text-[13px] font-medium text-[var(--oc-muted)]">
          {weather.start_time} → {weather.end_time}
        </span>
      </div>
      <div className="flex items-center gap-3">
        {weather.weather_code != null && <WeatherIcon weatherCode={weather.weather_code} size={36} />}
        <div>
          <p className="text-2xl font-bold tabular-nums text-[var(--oc-text)]">{formatTemperature(weather.temperature_c)}</p>
          <p className="text-[13px] text-[var(--oc-muted)]">
            {weather.weather_code != null ? getWeatherDescription(weather.weather_code).label : ''}
            {weather.apparent_temperature_c != null ? ` · ressenti ${formatTemperature(weather.apparent_temperature_c)}` : ''}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-[13px]">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[var(--oc-muted-soft)]">{label}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-[var(--oc-text-secondary)]">{value}</dd>
          </div>
        ))}
      </dl>
      {data.advice && data.advice.length > 0 && (
        <ul className="space-y-1.5 border-t border-[var(--oc-border)] pt-3">
          {data.advice.map(line => (
            <li key={line} className="flex gap-2 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
              <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />
              {line}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[13px] text-[var(--oc-muted-soft)]">
        {data.start_time_known ? '' : 'Départ supposé à 8 h. '}{data.location ? LOCATION_NOTES[data.location] : ''}
      </p>
    </section>
  )
}
