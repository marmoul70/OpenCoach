/**
 * Pluie aujourd'hui : une barre par heure (hauteur = risque), repères
 * toutes les 6 h, et le détail de l'heure touchée. Lisible sur mobile :
 * aucun libellé par barre.
 */

import { useState } from 'react'

import type { HourlyWeather } from '../types'

import { SectionHead } from './parts'
import { SunCurve, SunTimes } from './SunCurve'
import { formatBestWeatherWindow, formatHour, shortWindow } from './utils'

const TICKS = [0, 6, 12, 18]

function hourOf(value: string): number {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? -1 : date.getHours()
}

export function RainSection({ hours, now = new Date().getHours(), sun }: { hours: HourlyWeather[], now?: number, sun?: { sunrise: string, sunset: string } }) {
  const [selected, setSelected] = useState<number | null>(null)

  const wettest = hours.reduce<HourlyWeather | null>(
    (current, hour) => (!current || hour.precipitationProbability > current.precipitationProbability ? hour : current),
    null,
  )
  const maxRain = wettest?.precipitationProbability ?? 0
  // Au sec : seulement les heures qui restent, un créneau passé ne sert plus à rien.
  const dryWindow = formatBestWeatherWindow(hours.filter(hour => hourOf(hour.time) >= now && hour.precipitationProbability <= 20))
  const detail = selected != null ? hours[selected] : null

  return (
    <section aria-label="Pluie aujourd’hui" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <SectionHead title="Pluie aujourd’hui" aside="et course du soleil" />

      <dl className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2">
          <dt className="text-[13px] text-[var(--oc-muted)]">Risque max</dt>
          <dd className="text-[15px] font-bold text-[var(--oc-text)]">{maxRain} %</dd>
        </div>
        <div className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2">
          <dt className="text-[13px] text-[var(--oc-muted)]">Pic</dt>
          <dd className="text-[15px] font-bold text-[var(--oc-text)]">{wettest && maxRain > 0 ? formatHour(wettest.time) : '—'}</dd>
        </div>
        <div className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2">
          <dt className="text-[13px] text-[var(--oc-muted)]">Au sec ensuite</dt>
          <dd className="truncate text-[15px] font-bold text-[var(--oc-text)]" title={dryWindow}>{shortWindow(dryWindow)}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <div className="relative">
        <div className="flex h-[120px] items-end gap-[2px]" role="list" aria-label="Risque de pluie heure par heure">
          {hours.map((hour, index) => {
            const value = Math.max(0, Math.min(100, hour.precipitationProbability))
            const active = selected === index
            const past = hourOf(hour.time) < now
            return (
              <button
                key={hour.time}
                type="button"
                role="listitem"
                aria-label={`${formatHour(hour.time)} : ${value} %`}
                onClick={() => setSelected(active ? null : index)}
                onMouseEnter={() => setSelected(index)}
                className="flex h-full flex-1 items-end"
              >
                <span
                  className={`block w-full rounded-t-[3px] transition ${
                    active ? 'bg-[var(--oc-text)]' : past ? 'bg-[var(--oc-accent)] opacity-25' : 'bg-[var(--oc-accent)]'
                  }`}
                  style={{ height: `${Math.max(3, value)}%` }}
                />
              </button>
            )
          })}
        </div>
        {sun && <SunCurve sunrise={sun.sunrise} sunset={sun.sunset} now={new Date().getHours() + new Date().getMinutes() / 60} />}
        </div>
        <div className="relative mt-1 h-4 text-[13px] text-[var(--oc-muted)]" aria-hidden="true">
          {TICKS.map(tick => (
            <span key={tick} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(tick / 24) * 100}%` }}>
              {tick} h
            </span>
          ))}
        </div>
        {sun && <SunTimes sunrise={sun.sunrise} sunset={sun.sunset} />}
      </div>

      <p className="mt-3 min-h-[20px] text-[13px] text-[var(--oc-text-secondary)]" aria-live="polite">
        {detail
          ? `${formatHour(detail.time)} : ${detail.precipitationProbability} % de risque${detail.precipitation > 0 ? `, ${detail.precipitation.toLocaleString('fr-FR')} mm` : ''}.`
          : 'Touche une barre pour voir l’heure.'}
      </p>
    </section>
  )
}
