/** Météo du jour de la séance, à trois moments : choisir son créneau. */

import { CloudSun } from 'lucide-react'
import { useEffect, useState } from 'react'

import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { getWeather } from '../../weather/api'
import { useWeatherPlace } from '../../weather/weatherPlace'
import { WeatherIcon } from '../../weather/components/WeatherIcon'
import type { HourlyWeather } from '../../weather/types'
import { WeatherPaceAlert } from '../WeatherPace/WeatherPaceAlert'

const SLOTS = [
  { label: 'Matin', hour: '08' },
  { label: 'Midi', hour: '12' },
  { label: 'Soir', hour: '18' },
]

/** sessionId : alerte « veux-tu que j'allège la séance ? » si la chaleur prévue le justifie. */
export function SessionWeatherCard({ date, sessionId }: { date: string, sessionId?: string }) {
  const { latitude, longitude, name } = useWeatherPlace()
  const [hours, setHours] = useState<HourlyWeather[]>([])

  useEffect(() => {
    if (latitude == null || longitude == null) return
    let active = true
    getWeather({ latitude, longitude, name })
      .then(data => { if (active) setHours(data.hourly) })
      .catch(() => { if (active) setHours([]) })
    return () => { active = false }
  }, [latitude, longitude, name])

  const slots = SLOTS.flatMap(slot => {
    const weather = hours.find(item => item.time.startsWith(`${date}T${slot.hour}:`))
    return weather ? [{ ...slot, weather }] : []
  })
  // Jour passé ou au-delà des 7 jours de prévisions : rien à montrer.
  if (slots.length === 0) return null

  return (
    <section className={CARD} aria-label="Météo de la séance">
      <div className="flex items-center gap-2">
        <CloudSun className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h2 className={CARD_TITLE}>Météo du jour</h2>
        {name && <span className="ml-auto truncate text-[13px] text-[var(--oc-muted)]">{name}</span>}
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2 text-center">
        {slots.map(({ label, weather }) => (
          <li key={label} className="rounded-[12px] bg-[var(--oc-surface-muted)] px-2 py-3">
            <p className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</p>
            <div className="mt-1 flex justify-center"><WeatherIcon weatherCode={weather.weatherCode} size={28} /></div>
            <p className="mt-1 text-[18px] font-bold tabular-nums text-[var(--oc-text)]">{Math.round(weather.temperature)} °C</p>
            <p className="text-[13px] tabular-nums text-[var(--oc-muted)]">Pluie {Math.round(weather.precipitationProbability)} %</p>
            <p className="text-[13px] tabular-nums text-[var(--oc-muted)]">Vent {Math.round(weather.windSpeed)} km/h</p>
          </li>
        ))}
      </ul>
      {sessionId && <WeatherPaceAlert sessionId={sessionId} date={date} />}
    </section>
  )
}
