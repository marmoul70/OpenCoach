import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

import type { ActivityClimb } from '../../../core/activities'
import type { DistanceRange } from '../ActivityCharts/lanes'
import { formatClock, formatPace } from '../ActivityStreams/format'

import { CARD, CARD_TITLE } from './styles'

interface Props {
  climbs: ActivityClimb[]
  selected: DistanceRange | null
  onSelect: (range: DistanceRange | null) => void
}

function km(meters: number): string {
  return (meters / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

function grade(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

/** Montées et descentes marquantes ; un clic surligne le tronçon. */
export function ClimbsCard({ climbs, selected, onSelect }: Props) {
  if (climbs.length === 0) return null
  return (
    <section className={CARD} aria-label="Montées et descentes">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={CARD_TITLE}>Montées et descentes</h2>
        {selected && (
          <button type="button" onClick={() => onSelect(null)} className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            Tout le parcours
          </button>
        )}
      </div>
      <ul className="mt-3 space-y-2">
        {climbs.map(climb => {
          const up = climb.kind === 'climb'
          const active = selected?.startMeters === climb.start_distance_m && selected.endMeters === climb.end_distance_m
          const Icon = up ? ArrowUpRight : ArrowDownRight
          return (
            <li key={`${climb.kind}-${climb.start_distance_m}`}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(active ? null : { startMeters: climb.start_distance_m, endMeters: climb.end_distance_m })}
                className={`w-full rounded-xl border p-3 text-left text-xs transition-colors ${active ? 'border-amber-400 bg-amber-400/10' : 'border-[var(--oc-border)] hover:border-amber-400/60'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--oc-text)]">
                    <Icon className={`h-4 w-4 ${up ? 'text-orange-500' : 'text-sky-500'}`} aria-hidden="true" />
                    {up ? 'Montée' : 'Descente'} · {up ? '+' : '−'}{climb.elevation_m} m
                  </span>
                  <span className="tabular-nums text-[var(--oc-muted)]">km {km(climb.start_distance_m)} → {km(climb.end_distance_m)}</span>
                </div>
                <dl className="mt-2 grid grid-cols-4 gap-2 tabular-nums">
                  <div><dt className="text-[10px] text-[var(--oc-muted-soft)]">Pente</dt><dd className="font-semibold text-[var(--oc-text-secondary)]">{grade(climb.grade_percent)}</dd></div>
                  <div><dt className="text-[10px] text-[var(--oc-muted-soft)]">Temps</dt><dd className="font-semibold text-[var(--oc-text-secondary)]">{formatClock(climb.duration_seconds)}</dd></div>
                  <div>
                    <dt className="text-[10px] text-[var(--oc-muted-soft)]">{up ? 'Vit. asc.' : 'Allure'}</dt>
                    <dd className="font-semibold text-[var(--oc-text-secondary)]">
                      {up && climb.vertical_speed_m_per_hour != null ? `${climb.vertical_speed_m_per_hour} m/h` : formatPace(climb.pace_seconds_per_km)}
                    </dd>
                  </div>
                  <div><dt className="text-[10px] text-[var(--oc-muted-soft)]">FC moy.</dt><dd className="font-semibold text-[var(--oc-text-secondary)]">{climb.average_heart_rate ?? '—'}</dd></div>
                </dl>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
