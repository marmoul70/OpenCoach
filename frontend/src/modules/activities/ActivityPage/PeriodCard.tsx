/**
 * En-tête du fil : période, kilomètres en grand, écart avec la période
 * d'avant et volume en barres. Toucher une barre affiche son détail.
 */

import { useState } from 'react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import {
  deltaLabel,
  measured,
  measureOf,
  PREVIOUS_LABELS,
  totalsLine,
  type Bucket,
  type Measure,
  type Totals,
} from './period'
import type { ActivityPageState } from './useActivityPage'
import { formatSummaryDistance, formatSummaryDuration, type PeriodFilter } from './utils'


const PERIODS: Array<[PeriodFilter, string]> = [
  ['7d', '7 j'],
  ['30d', '30 j'],
  ['3m', '3 mois'],
  ['6m', '6 mois'],
  ['1y', '1 an'],
  ['all', 'Tout'],
]


export function PeriodCard({ page }: { page: ActivityPageState }) {
  const { period, summary, previousSummary, buckets, refreshing } = page
  // La barre choisie est oubliée d'elle-même quand la période change (clé absente).
  const [pinned, setPinned] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)

  const measure = measureOf(summary)
  const chosen = buckets.find(bucket => bucket.key === (hovered ?? pinned))
  const shown: Totals = chosen ?? summary
  const delta = chosen ? null : deltaLabel(summary, previousSummary, measure)

  return (
    <section
      aria-label="Résumé de la période"
      className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-3 text-white ring-1 ring-white/5 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-end lg:gap-10 lg:p-5"
    >
      <NightWatermark motif="contours" />
      <div>
        <PeriodPicker page={page} />
        <div
          aria-live="polite"
          className={`px-1 pt-4 transition-opacity lg:pt-5 ${refreshing ? 'opacity-50' : ''}`}
        >
          <div className="flex min-h-[46px] items-start justify-between gap-3">
            <BigNumber totals={shown} measure={measure} />
            {delta && (
              <p className="shrink-0 text-right">
                <span className="inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[13px] font-semibold tabular-nums text-[var(--oc-night-accent)]">
                  {delta}
                </span>
                <span className="mt-0.5 block text-[13px] text-[var(--oc-night-text-4)]">{PREVIOUS_LABELS[period]}</span>
              </p>
            )}
            {chosen && (
              <p className="pt-1 text-right text-[13px] font-semibold text-[var(--oc-night-accent)] first-letter:uppercase">{chosen.title}</p>
            )}
          </div>
          <p className="mt-1.5 text-[14px] tabular-nums text-[var(--oc-night-text-3)]">{totalsLine(shown, measure)}</p>
        </div>
      </div>

      <div className={`px-1 pt-3 transition-opacity lg:pt-0 ${refreshing ? 'opacity-50' : ''}`}>
        <Bars
          buckets={buckets}
          measure={measure}
          chosen={chosen?.key}
          onHover={setHovered}
          onPick={key => setPinned(current => (current === key ? null : key))}
        />
      </div>
    </section>
  )
}


function PeriodPicker({ page }: { page: ActivityPageState }) {
  return (
    <div role="group" aria-label="Période" className="flex justify-between gap-0.5 rounded-full bg-white/10 p-[3px]">
      {PERIODS.map(([value, label]) => {
        const active = page.period === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => page.setPeriod(value)}
            className={[
              'oc-tap h-[34px] flex-auto whitespace-nowrap rounded-full px-1.5 text-[13px] font-semibold transition-colors',
              active
                ? 'bg-[var(--oc-brand-500)] text-white'
                : 'text-[var(--oc-night-text-4)] hover:text-white',
            ].join(' ')}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}


/** Au dixième sous 100 km, au kilomètre ensuite. */
function formatKilometres(distanceM: number): string {
  const digits = distanceM < 99_950 ? 1 : 0
  return (distanceM / 1000).toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}


function BigNumber({ totals, measure }: { totals: Totals, measure: Measure }) {
  const [value, unit] = measure === 'distance'
    ? [formatKilometres(totals.distanceM), 'km']
    : [formatSummaryDuration(totals.durationSeconds), '']
  return (
    <p className="whitespace-nowrap text-[42px] font-extrabold leading-none tracking-[-0.03em] text-white">
      {value}
      {unit && <span className="ml-1 text-[18px] tracking-[-0.02em] text-[var(--oc-night-text-4)]">{unit}</span>}
    </p>
  )
}


function Bars({ buckets, measure, chosen, onHover, onPick }: {
  buckets: Bucket[]
  measure: Measure
  chosen?: string
  onHover: (key: string | null) => void
  onPick: (key: string) => void
}) {
  const highest = Math.max(...buckets.map(bucket => measured(bucket, measure)), 1)
  const dense = buckets.length > 8

  return (
    <div role="group" aria-label="Volume de la période" className={`flex ${dense ? 'gap-1 lg:gap-2' : 'gap-2 lg:gap-4'}`}>
      {buckets.map((bucket, index) => {
        const value = measured(bucket, measure)
        const strong = chosen ? bucket.key === chosen : bucket.current
        const last = index === buckets.length - 1
        return (
          <button
            key={bucket.key}
            type="button"
            aria-pressed={bucket.key === chosen}
            aria-label={`${bucket.title} : ${
              measure === 'distance' ? formatSummaryDistance(bucket.distanceM) : formatSummaryDuration(bucket.durationSeconds)
            }`}
            onClick={() => onPick(bucket.key)}
            onPointerEnter={event => event.pointerType === 'mouse' && onHover(bucket.key)}
            onPointerLeave={() => onHover(null)}
            className="min-w-0 flex-1"
          >
            <span className="flex h-14 items-end justify-center lg:h-[88px]">
              <span
                className={`block w-full max-w-[34px] lg:max-w-[92px] ${value > 0 ? (dense ? 'rounded-[4px]' : 'rounded-[7px]') : 'rounded-[2px]'}`}
                style={{
                  height: value > 0 ? `max(8px, ${(100 * value) / highest}%)` : 4,
                  background: value > 0
                    ? strong ? 'var(--oc-night-accent)' : 'color-mix(in srgb, var(--oc-night-accent) 38%, var(--oc-nav-bg))'
                    : strong ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.15)',
                }}
              />
            </span>
            <span
              aria-hidden="true"
              className={[
                'mt-1.5 flex h-[18px] whitespace-nowrap text-[13px] leading-[18px] tabular-nums',
                last && bucket.label.length > 4 && dense ? 'justify-end' : 'justify-center',
                strong ? 'font-bold text-[var(--oc-night-accent)]' : 'font-medium text-[var(--oc-night-text-4)]',
              ].join(' ')}
            >
              {bucket.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
