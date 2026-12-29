/**
 * Éléments de l'onglet Forme (OpenCoach Allure, lot 6) : tuile d'un
 * indicateur avec sa courbe.
 */

import { useId } from 'react'

import { areaPath, smoothPath, usualRange } from '../../components/charts/paths'
import { isOutOfRange, OUT_TEXT, OUT_TILE, toneWord, type IndicatorTone } from '../../components/ui/indicatorTone'

import type {
  WellnessTrendPoint,
} from '../../core/wellness'


/** Courbe lissée, plage habituelle en fond, dernier point marqué. */
export function Sparkline({
  points,
  color = 'var(--oc-accent)',
}: {
  points: WellnessTrendPoint[]
  color?: string
}) {
  const gradientId = `spark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  if (points.length < 2) {
    return <div className="h-12" aria-hidden="true" />
  }

  const values = points.map((point) => point.value)
  const range = usualRange(values)
  const min = Math.min(...values, ...(range ?? []))
  const max = Math.max(...values, ...(range ?? []))
  const span = max - min || 1
  const y = (value: number) => 42 - ((value - min) / span) * 36
  const step = 100 / (points.length - 1)
  const line = values.map((value, index) => [index * step, y(value)] as const)
  const last = line[line.length - 1]

  return (
    <span className="relative block h-12" aria-hidden="true">
      <svg viewBox="0 0 100 48" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.18" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {range && (
          <rect x="0" y={y(range[1])} width="100" height={Math.max(1, y(range[0]) - y(range[1]))} rx="2" fill="var(--oc-surface-muted)" />
        )}
        <path d={areaPath(line, 48)} fill={`url(#${gradientId})`} />
        <path d={smoothPath(line)} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--oc-surface)]"
        style={{ left: `${last[0]}%`, top: `${(last[1] / 48) * 100}%`, background: color }}
      />
    </span>
  )
}


export function MetricTrendTile({
  label,
  value,
  detail,
  chip,
  points,
  color,
  tone,
  onOpen,
}: {
  label: string
  value: string
  detail: string
  /** Écart du jour à la moyenne de la période, en pastille. */
  chip?: string | null
  points: WellnessTrendPoint[]
  color?: string
  /** Niveau du jour selon le coach : orange hors de la plage. */
  tone?: IndicatorTone
  onOpen: () => void
}) {
  const out = isOutOfRange(tone)
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex min-w-0 flex-col rounded-[14px] p-4 text-left transition hover:border-[var(--oc-border-strong)] ${out ? OUT_TILE : 'border border-[var(--oc-border)] bg-[var(--oc-surface)]'}`}
    >
      <span className="flex flex-col items-start gap-1">
        <span className="text-[13px] font-medium text-[var(--oc-muted)]">
          {label}
          {toneWord(tone) && <span className="sr-only"> : {toneWord(tone)}</span>}
        </span>
        {chip && (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">
            {chip}
          </span>
        )}
      </span>
      <span className={`mt-0.5 text-[26px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] ${out ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>
        {value}
      </span>
      <span className="text-[13px] text-[var(--oc-muted)]">{detail}</span>
      <span className="mt-3 block">
        <Sparkline points={points} color={out ? 'var(--oc-warning)' : color} />
      </span>
    </button>
  )
}
