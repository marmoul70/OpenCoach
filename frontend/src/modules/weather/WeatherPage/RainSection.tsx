/**
 * Pluie aujourd'hui : une barre par heure (hauteur = risque), repères
 * toutes les 6 h, et le détail de l'heure touchée. Lisible sur mobile :
 * aucun libellé par barre.
 */

import { useState } from 'react'

import type { HourlyWeather } from '../types'

import { formatBestWeatherWindow, formatHour, shortWindow } from './utils'

const TICKS = [0, 6, 12, 18]

function hourOf(value: string): number {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? -1 : date.getHours()
}

export function RainSection({ hours }: { hours: HourlyWeather[] }) {
  const [selected, setSelected] = useState<number | null>(null)

  const wettest = hours.reduce<HourlyWeather | null>(
    (current, hour) => (!current || hour.precipitationProbability > current.precipitationProbability ? hour : current),
    null,
  )
  const maxRain = wettest?.precipitationProbability ?? 0
  const dryWindow = formatBestWeatherWindow(hours.filter(hour => hour.precipitationProbability <= 20))
  const now = new Date().getHours()
  const detail = selected != null ? hours[selected] : null

  return (
    <section className="rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <p className="text-[13px] font-bold text-sky-600 dark:text-sky-400">Pluie aujourd’hui</p>
      <h2 className="mt-1 text-[14px] font-semibold tracking-[-0.015em] text-[var(--oc-text)]">Risque de précipitations</h2>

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
          <dt className="text-[13px] text-[var(--oc-muted)]">Au sec</dt>
          <dd className="truncate text-[15px] font-bold text-[var(--oc-text)]" title={dryWindow}>{shortWindow(dryWindow)}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <div className="flex h-[96px] items-end gap-[2px]" role="list" aria-label="Risque de pluie heure par heure">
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
                    active ? 'bg-sky-600 dark:bg-sky-300' : past ? 'bg-sky-500/35' : 'bg-sky-500/80 dark:bg-sky-400/80'
                  }`}
                  style={{ height: `${Math.max(3, value)}%` }}
                />
              </button>
            )
          })}
        </div>
        <div className="relative mt-1 h-4 text-[13px] text-[var(--oc-muted)]" aria-hidden="true">
          {TICKS.map(tick => (
            <span key={tick} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(tick / 24) * 100}%` }}>
              {tick} h
            </span>
          ))}
        </div>
      </div>

      <p className="mt-3 min-h-[20px] text-[13px] text-[var(--oc-text-secondary)]" aria-live="polite">
        {detail
          ? `${formatHour(detail.time)} : ${detail.precipitationProbability} % de risque${detail.precipitation > 0 ? `, ${detail.precipitation.toLocaleString('fr-FR')} mm` : ''}.`
          : 'Touche une barre pour voir l’heure.'}
      </p>
    </section>
  )
}
