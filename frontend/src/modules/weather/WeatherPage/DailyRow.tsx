/**
 * Une journée de la tendance : jour, icône, temps prévu et pluie sur la
 * première ligne ; températures sur la seconde (lisible sur mobile).
 */

import { Droplets } from 'lucide-react'

import { getWeatherDescription } from '../logic'
import type { DailyWeather } from '../types'
import { WeatherIcon } from '../components/WeatherIcon'
import { formatDay } from './utils'

export function DailyRow({
  day,
  today,
  weeklyMin,
  weeklyMax,
}: {
  day: DailyWeather
  today: boolean
  weeklyMin: number
  weeklyMax: number
}) {
  const description = getWeatherDescription(day.weatherCode)
  const range = Math.max(1, weeklyMax - weeklyMin)
  const start = ((day.temperatureMin - weeklyMin) / range) * 100
  const width = Math.max(8, ((day.temperatureMax - day.temperatureMin) / range) * 100)
  const rain = Math.round(day.precipitationProbabilityMax)

  return (
    <div
      className={`border-b border-[var(--oc-border)] py-3 last:border-b-0 ${
        today ? '-mx-2 rounded-[10px] bg-[var(--oc-success-soft)] px-2' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <p className={`w-[84px] shrink-0 text-[14px] font-semibold ${today ? 'text-[var(--oc-success)]' : 'text-[var(--oc-text-secondary)]'}`}>
          {today ? 'Aujourd’hui' : formatDay(day.date)}
        </p>
        <WeatherIcon weatherCode={day.weatherCode} size={24} />
        <p className="min-w-0 flex-1 truncate text-[13px] text-[var(--oc-muted)]">{description.label}</p>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] text-sky-600 dark:text-sky-400">
          <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
          {rain} %
          {day.precipitationSum > 0 && (
            <span className="text-[var(--oc-muted)]"> · {day.precipitationSum.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mm</span>
          )}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2 pl-[120px]">
        <span className="w-8 shrink-0 text-right text-[13px] font-medium text-[var(--oc-muted)]">{Math.round(day.temperatureMin)}°</span>
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]">
          <div
            className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky-400/70 via-[var(--oc-zone-2)] to-amber-400/80"
            style={{ left: `${start}%`, width: `${Math.min(width, 100 - start)}%` }}
          />
        </div>
        <span className="w-8 shrink-0 text-[13px] font-semibold text-[var(--oc-text-secondary)]">{Math.round(day.temperatureMax)}°</span>
      </div>
    </div>
  )
}
