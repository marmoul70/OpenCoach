/**
 * Graphique « Pluie aujourd'hui » : nuit teintée en fond, barres de risque de pluie
 * touchables, arc du soleil par-dessus (sans capter le toucher), trait de l'heure
 * actuelle, puis l'axe des heures et le lever et le coucher à leur place.
 */

import { Sunrise, Sunset } from 'lucide-react'

import { smoothPath, areaPath, type Point } from '../../../components/charts/paths'
import type { HourlyWeather } from '../types'
import { clock, decimalHour, sunHeight } from './sunPath'
import { formatHour } from './utils'

const W = 240
const H = 100
const BASE = 96
const TOP = 24
const TICKS = [0, 6, 12, 18, 24]

function barTone(value: number, past: boolean, active: boolean): string {
  if (active) return 'bg-[var(--oc-text)]'
  const color = value >= 60 ? 'bg-[var(--oc-accent)]' : value >= 30 ? 'bg-[color-mix(in_srgb,var(--oc-accent)_60%,var(--oc-surface))]' : 'bg-[color-mix(in_srgb,var(--oc-accent)_28%,var(--oc-surface))]'
  return `${color} ${past ? 'opacity-40' : ''}`
}

export function RainSunChart({ hours, selected, onSelect, now, sun }: {
  hours: HourlyWeather[]
  selected: number | null
  onSelect: (index: number | null) => void
  now: number
  sun?: { sunrise: string, sunset: string }
}) {
  const rise = sun ? decimalHour(sun.sunrise) : null
  const set = sun ? decimalHour(sun.sunset) : null
  const hasSun = rise !== null && set !== null && set > rise
  const arc: Point[] = hasSun
    ? Array.from({ length: 49 }, (_, index) => rise + (set - rise) * index / 48).map(hour => [hour / 24 * W, BASE - (sunHeight(hour, rise, set) ?? 0) * (BASE - TOP)])
    : []
  const sunNow = hasSun ? sunHeight(now, rise, set) : null

  return (
    <div>
      <div className="relative h-[150px] overflow-hidden rounded-[12px] bg-[color-mix(in_srgb,var(--oc-accent)_9%,var(--oc-surface-muted))]">
        {hasSun && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0"
            style={{ left: `${(rise - 0.6) / 24 * 100}%`, width: `${(set - rise + 1.2) / 24 * 100}%`, background: 'linear-gradient(to bottom, color-mix(in srgb, #ffb547 16%, var(--oc-surface)), var(--oc-surface))', maskImage: 'linear-gradient(to right, transparent, black 14%, black 86%, transparent)', WebkitMaskImage: 'linear-gradient(to right, transparent, black 14%, black 86%, transparent)' }}
          />
        )}

        <div className="absolute inset-x-1 bottom-0 top-0 flex items-end gap-[3px]" role="list" aria-label="Risque de pluie heure par heure">
          {hours.map((hour, index) => {
            const value = Math.max(0, Math.min(100, hour.precipitationProbability))
            const active = selected === index
            const past = new Date(hour.time).getHours() < Math.floor(now)
            return (
              <button
                key={hour.time}
                type="button"
                role="listitem"
                aria-label={`${formatHour(hour.time)} : ${value} %`}
                onClick={() => onSelect(active ? null : index)}
                onMouseEnter={() => onSelect(index)}
                className="relative flex h-full flex-1 items-end"
              >
                <span className={`block w-full rounded-t-[5px] transition ${barTone(value, past, active)}`} style={{ height: value > 0 ? `${4 + value * 0.66}%` : '3px' }} />
              </button>
            )
          })}
        </div>

        {hasSun && (
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <linearGradient id="sun-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffb547" stopOpacity="0.28" />
                <stop offset="1" stopColor="#ffb547" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="sun-stroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#f2793a" />
                <stop offset="0.5" stopColor="#ffb21f" />
                <stop offset="1" stopColor="#f2793a" />
              </linearGradient>
            </defs>
            <path d={areaPath(arc, BASE)} fill="url(#sun-fill)" />
            <path d={smoothPath(arc)} fill="none" stroke="url(#sun-stroke)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
        )}

        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-[var(--oc-text)] opacity-30" style={{ left: `${now / 24 * 100}%` }} />
        {sunNow !== null && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffb21f]"
            style={{ left: `${now / 24 * 100}%`, top: `${(BASE - sunNow * (BASE - TOP)) / H * 100}%`, boxShadow: '0 0 0 4px rgba(255,178,31,0.28), 0 0 16px 4px rgba(255,150,40,0.55)' }}
          />
        )}
      </div>

      <div className="relative mt-1.5 h-4 text-[13px] text-[var(--oc-muted)]" aria-hidden="true">
        {TICKS.map(tick => (
          <span key={tick} className={`absolute whitespace-nowrap ${tick === 0 ? '' : tick === 24 ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: `${tick / 24 * 100}%` }}>{tick} h</span>
        ))}
      </div>
      {hasSun && (
        <div className="relative mt-1.5 h-5 text-[13px] font-semibold text-[var(--oc-warning)]" role="img" aria-label={`Lever du soleil à ${clock(rise)}, coucher à ${clock(set)}`}>
          <span className="absolute flex -translate-x-1/2 items-center gap-1 whitespace-nowrap" style={{ left: `${rise / 24 * 100}%` }}>
            <Sunrise className="h-4 w-4" aria-hidden="true" />{clock(rise)}
          </span>
          <span className="absolute flex -translate-x-1/2 items-center gap-1 whitespace-nowrap" style={{ left: `${set / 24 * 100}%` }}>
            <Sunset className="h-4 w-4" aria-hidden="true" />{clock(set)}
          </span>
        </div>
      )}
    </div>
  )
}
