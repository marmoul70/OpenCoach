/**
 * Volume de course par mois : barres cobalt, une seule série.
 * Survol ou appui sur une barre : km et D+ du mois.
 */

import { useState } from 'react'

import { formatNumber, type SeasonReview } from './seasonApi'

export function MonthlyVolumeChart({ months }: { months: SeasonReview['months'] }) {
  const [selected, setSelected] = useState<number | null>(null)
  const maximum = Math.max(...months.map(month => month.distance_km), 1)
  const busiest = months.reduce((best, month) => (month.distance_km > best.distance_km ? month : best), months[0])
  const shown = months.find(month => month.month === selected) ?? busiest

  return (
    <div className="mt-3">
      <p className="text-[14px] text-[var(--oc-text-secondary)]" aria-live="polite">
        <span className="font-semibold capitalize text-[var(--oc-text)]">{shown.label}</span>
        {' : '}{formatNumber(shown.distance_km)} km · {formatNumber(shown.elevation_gain_m)} m D+
      </p>
      <div className="mt-3 flex h-[140px] items-end gap-[2px]" role="list">
        {months.map(month => (
          <button
            key={month.month}
            type="button"
            role="listitem"
            aria-label={`${month.label} : ${formatNumber(month.distance_km)} km`}
            onMouseEnter={() => setSelected(month.month)}
            onFocus={() => setSelected(month.month)}
            onClick={() => setSelected(month.month)}
            className="group flex h-full flex-1 flex-col items-center justify-end"
          >
            <span
              className={`w-full max-w-[28px] rounded-t-[4px] transition-colors ${
                shown.month === month.month ? 'bg-[var(--oc-accent)]' : 'bg-[var(--oc-accent)]/45 group-hover:bg-[var(--oc-accent)]/70'
              }`}
              style={{ height: `${month.distance_km > 0 ? Math.max(3, (month.distance_km / maximum) * 100) : 0}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex gap-[2px] border-t border-[var(--oc-border)] pt-1">
        {months.map(month => (
          <span key={month.month} className="flex-1 text-center text-[13px] uppercase text-[var(--oc-muted)]">
            {month.label[0]}
          </span>
        ))}
      </div>
    </div>
  )
}
