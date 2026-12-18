/** « Face à 2025 » : kilomètres cumulés des deux années, superposés jour pour jour. */

import { formatNumber, type SeasonReview } from './seasonApi'
import { evolution, MONTH_INITIALS } from './seasonMath'
import { ASIDE, CARD, TITLE } from './styles'

// 53 tranches de sept jours : la dernière n'en compte qu'un ou deux.
const SLOTS = 53

function line(values: number[], top: number): string {
  return ['M0 100', ...values.map((value, index) => `L${((index + 1) / SLOTS * 1000).toFixed(1)} ${(100 - value / top * 94).toFixed(1)}`)].join(' ')
}

export function YearCompare({ review }: { review: SeasonReview }) {
  const { previous, cumulative, previous_cumulative: before, totals, year } = review
  if (!previous || before.length === 0 || cumulative.length === 0) return null
  const top = Math.max(cumulative.at(-1) ?? 0, before.at(-1) ?? 0, 1)
  const current = line(cumulative, top)
  const endX = cumulative.length / SLOTS
  const endY = (cumulative.at(-1) ?? 0) / top * 0.94
  const changes = [
    ['Dénivelé', evolution(totals.elevation_gain_m, previous.elevation_gain_m)],
    ['Temps', evolution(totals.minutes, previous.minutes)],
    ['Sorties', evolution(totals.count, previous.count)],
  ]
  return (
    <section className={`${CARD} flex min-w-0 flex-col`} aria-label={`Face à ${year - 1}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Face à {year - 1}</h2>
        <p className={ASIDE}>{review.in_progress ? 'à la même date' : 'année complète'}</p>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-[18px] gap-y-1 text-[14px]">
        <span className="flex items-center gap-2 text-[var(--oc-text)]">
          <i aria-hidden="true" className="h-[3px] w-4 rounded-full bg-[var(--oc-accent)]" /><b>{year}</b> {formatNumber(totals.distance_km)} km
        </span>
        <span className="flex items-center gap-2 text-[var(--oc-muted)]">
          <i aria-hidden="true" className="w-4 border-t-2 border-dashed border-[var(--oc-neutral-mark)]" /><b>{year - 1}</b> {formatNumber(previous.distance_km)} km
        </span>
      </p>
      <div className="relative mt-3 min-h-[150px] flex-1 lg:min-h-[190px]" role="img" aria-label={`${formatNumber(totals.distance_km)} km en ${year}, ${formatNumber(previous.distance_km)} km en ${year - 1}${review.in_progress ? ' à la même date' : ''}`}>
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path d={`${current} L${endX * 1000} 100 Z`} fill="var(--oc-accent-soft)" />
          <path d={line(before, top)} fill="none" stroke="var(--oc-neutral-mark)" strokeWidth={2} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <path d={current} fill="none" stroke="var(--oc-accent)" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden="true" className="absolute h-3 w-3 -translate-x-1/2 translate-y-1/2 rounded-full border-[2.5px] border-[var(--oc-surface)] bg-[var(--oc-accent)]" style={{ left: `${endX * 100}%`, bottom: `${endY * 100}%` }} />
      </div>
      <div aria-hidden="true" className="mt-1.5 flex text-[13px] text-[var(--oc-muted)]">
        {MONTH_INITIALS.map((initial, index) => <span key={index} className="flex-1 text-center">{initial}</span>)}
      </div>
      <dl className="mt-3.5 grid grid-cols-3 gap-2">
        {changes.map(([label, value]) => (
          <div key={label} className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2.5">
            <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
            <dd className="text-[17px] font-extrabold tabular-nums text-[var(--oc-text)]">{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
