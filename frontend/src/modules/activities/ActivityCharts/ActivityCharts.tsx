import { useMemo, type PointerEvent } from 'react'

import type { ActivityChartPoint } from '../../../core/activities'

import {
  buildAxis,
  buildLanes,
  distanceRatio,
  formatAxisValue,
  nearestIndex,
  type DistanceRange,
} from './lanes'

const WIDTH = 600
const LANE_HEIGHT = 56

const CARD = 'rounded-xl border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 dark:border-[var(--oc-border)] dark:bg-[var(--oc-surface)]/[0.025]'
const TITLE = 'text-xs font-bold uppercase tracking-[0.1em] text-[var(--oc-muted)]'

interface Props {
  points: ActivityChartPoint[]
  hoverIndex?: number | null
  onHover?: (index: number | null) => void
  highlight?: DistanceRange | null
}

/** Courbes FC, allure, altitude, cadence et puissance avec un curseur commun. */
export function ActivityCharts({ points, hoverIndex = null, onHover, highlight = null }: Props) {
  const axis = useMemo(() => buildAxis(points), [points])
  const lanes = useMemo(() => buildLanes(points, axis, WIDTH, LANE_HEIGHT), [points, axis])
  if (lanes.length === 0) return null

  const hovered = hoverIndex != null ? points[hoverIndex] ?? null : null
  const cursor = hovered && hoverIndex != null ? axis.positions[hoverIndex] * 100 : null
  const start = highlight ? distanceRatio(points, axis, highlight.startMeters) : null
  const end = highlight ? distanceRatio(points, axis, highlight.endMeters) : null
  const band = start != null && end != null && end > start ? { x: start * WIDTH, width: (end - start) * WIDTH } : null
  const hasAdjusted = lanes.some(lane => lane.secondaryPath)

  const track = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (!onHover || rect.width <= 0) return
    onHover(nearestIndex(axis, Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))))
  }

  return (
    <section className={CARD} aria-label="Courbes de la sortie">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className={TITLE}>Courbe de la sortie</h4>
        <span className="text-[11px] tabular-nums text-[var(--oc-muted)]" aria-live="polite">
          {hovered
            ? `${formatAxisValue(axis, hovered)}${axis.byDistance ? ` · ${formatAxisValue({ ...axis, byDistance: false }, hovered)}` : ''}`
            : 'Glisse sur les courbes pour lire les valeurs'}
        </span>
      </div>
      <div
        className="relative mt-3 touch-pan-y select-none space-y-2"
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => onHover?.(null)}
        data-testid="activity-charts"
      >
        {lanes.map(lane => {
          const secondary = hovered && lane.secondaryValue ? lane.secondaryValue(hovered) : null
          return (
            <div key={lane.key}>
              <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
                <span className={`font-semibold ${lane.color}`}>{lane.label}</span>
                <span className={hovered ? 'font-semibold text-[var(--oc-text)]' : 'text-[var(--oc-muted-soft)]'}>
                  {hovered
                    ? `${lane.format(lane.value(hovered))}${secondary != null ? ` · ajustée ${lane.format(secondary)}` : ''}`
                    : `${lane.format(lane.range[0])} – ${lane.format(lane.range[1])}`}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${WIDTH} ${LANE_HEIGHT}`}
                preserveAspectRatio="none"
                className={`h-14 w-full ${lane.color}`}
                role="img"
                aria-label={`${lane.label} au fil de la sortie`}
              >
                {band && <rect x={band.x} width={band.width} y={0} height={LANE_HEIGHT} className="fill-amber-400/25" data-testid="chart-highlight" />}
                {lane.area && lane.path && (
                  <path d={`${lane.path} L${WIDTH} ${LANE_HEIGHT} L0 ${LANE_HEIGHT} Z`} fill="currentColor" fillOpacity="0.12" />
                )}
                {lane.secondaryPath && (
                  <path d={lane.secondaryPath} fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="4 3" strokeOpacity="0.55" vectorEffect="non-scaling-stroke" data-series={`${lane.key}-adjusted`} />
                )}
                <path d={lane.path} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" data-series={lane.key} />
              </svg>
            </div>
          )
        })}
        {cursor != null && (
          <div className="pointer-events-none absolute inset-y-0 w-px bg-[var(--oc-text)] opacity-40" style={{ left: `${cursor}%` }} data-testid="chart-cursor" />
        )}
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-[var(--oc-muted-soft)]">
        <span>{axis.byDistance ? '0 km' : '0:00'}</span>
        {hasAdjusted && <span>Pointillés : allure ajustée à la pente</span>}
        <span>{points.length > 0 ? formatAxisValue(axis, points[points.length - 1]) : ''}</span>
      </div>
    </section>
  )
}
