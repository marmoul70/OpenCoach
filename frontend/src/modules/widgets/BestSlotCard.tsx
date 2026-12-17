/**
 * « Meilleur créneau » : la météo heure par heure de la journée, avec le
 * moment le plus agréable pour la séance du jour. Affiché seulement s'il
 * reste une séance de course à faire aujourd'hui et un créneau possible.
 */

import { useEffect, useState } from 'react'

import { useAthleteProfile } from '../../core/profile'
import type { TrainingSession } from '../training/types'
import { getWeather } from '../weather/api'
import type { WeatherData } from '../weather/types'
import { Kicker, Panel } from '../today/parts'
import { bestSlot, todayOutdoorSession } from './bestSlot'

export function BestSlotCard({ sessions, date }: { sessions: TrainingSession[], date: string }) {
  const { location } = useAthleteProfile()
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const session = todayOutdoorSession(sessions)

  useEffect(() => {
    if (!session || location.latitude == null || location.longitude == null) return
    let cancelled = false
    getWeather({ name: location.name ?? '', latitude: location.latitude, longitude: location.longitude })
      .then(data => { if (!cancelled) setWeather(data) })
      .catch(() => { if (!cancelled) setWeather(null) })
    return () => { cancelled = true }
  }, [session, location.latitude, location.longitude, location.name])

  if (!session || !weather) return null
  const slot = bestSlot(weather.hourly, weather.daily.find(day => day.date === date), date, new Date(), session.durationMinutes)
  if (!slot) return null

  const temperatures = slot.hours.map(hour => hour.temperature)
  const low = Math.min(...temperatures)
  const high = Math.max(...temperatures)
  const height = (value: number) => 14 + ((value - low) / (high - low || 1)) * 34

  return (
    <Panel ariaLabel="Meilleur créneau">
      <div className="flex items-baseline justify-between gap-3">
        <Kicker>Meilleur créneau</Kicker>
        <span className="truncate text-[13px] text-[var(--oc-muted)]">{session.title}</span>
      </div>
      <p className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
        {slot.start} h – {slot.end} h
      </p>
      <p className="text-[14px] text-[var(--oc-muted)]">{slot.summary}</p>

      <div className="mt-4 flex items-end gap-1" aria-hidden="true">
        {slot.hours.map(hour => (
          <div key={hour.hour} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className={`text-[13px] font-semibold tabular-nums ${hour.best ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'} ${hour.past ? 'opacity-50' : ''}`}>
              {hour.temperature}°
            </span>
            <span
              className={[
                'block w-full rounded-[5px]',
                hour.best ? 'bg-[var(--oc-accent)]' : hour.rainy ? 'bg-[var(--oc-border-strong)]' : 'bg-[var(--oc-accent)] opacity-25',
                hour.past && !hour.best ? 'opacity-10' : '',
              ].join(' ')}
              style={{ height: height(hour.temperature) }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[13px] text-[var(--oc-muted)]" aria-hidden="true">
        <span>{slot.hours[0]?.hour} h</span>
        <span>{slot.hours.at(-1)?.hour} h</span>
      </div>
    </Panel>
  )
}
