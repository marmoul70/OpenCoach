/**
 * Deux courbes superposées au fil de la distance (A cobalt, B orange), avec un curseur commun :
 * toucher ou survoler montre les deux valeurs au même kilomètre.
 */

import { useState } from 'react'

import { smoothPath } from '../../../components/charts/paths'
import { domain } from './compareMath'

const WIDTH = 600
const HEIGHT = 170
const PAD = 8

export interface CompareChartProps {
  title: string
  km: number[]
  a: (number | null)[]
  b?: (number | null)[]
  format: (value: number) => string
  /** Allure : plus petit = plus rapide, dessiné en haut. */
  invert?: boolean
  minSpan: number
  /** Ligne de référence (zéro de l'écart). */
  zero?: boolean
  labels: [string, string?]
}

function pieces(values: (number | null)[], x: (index: number) => number, y: (value: number) => number): string[] {
  const out: string[] = []
  let current: [number, number][] = []
  values.forEach((value, index) => {
    if (value == null) {
      if (current.length > 1) out.push(smoothPath(current))
      current = []
      return
    }
    current.push([x(index), y(value)])
  })
  if (current.length > 1) out.push(smoothPath(current))
  return out
}

export function CompareChart({ title, km, a, b, format, invert = false, minSpan, zero = false, labels }: CompareChartProps) {
  const [hover, setHover] = useState<number | null>(null)
  const range = domain([...a, ...(b ?? []), ...(zero ? [0] : [])], minSpan)
  if (!range || km.length < 2) return null
  const [low, high] = range
  const x = (index: number) => PAD + (index / (km.length - 1)) * (WIDTH - 2 * PAD)
  const y = (value: number) => {
    const ratio = (value - low) / (high - low)
    return PAD + (invert ? ratio : 1 - ratio) * (HEIGHT - 2 * PAD)
  }
  const pick = (clientX: number, rect: DOMRect) => {
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    setHover(Math.round(ratio * (km.length - 1)))
  }
  const at = hover ?? null
  const valueA = at != null ? a[at] : null
  const valueB = at != null && b ? b[at] : null

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[13px] font-bold text-[var(--oc-text)]">{title}</span>
        <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">
          {at != null
            ? <>km {km[at].toLocaleString('fr-FR', { maximumFractionDigits: 1 })} · <span className="font-semibold text-[var(--oc-text)]">{valueA != null ? format(valueA) : '—'}</span>{b && <> / <span className="font-semibold text-[var(--oc-text)]">{valueB != null ? format(valueB) : '—'}</span></>}</>
            : 'Touche la courbe'}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-1.5 h-auto w-full touch-none select-none"
        role="img"
        aria-label={title}
        data-no-gesture
        onPointerMove={event => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerDown={event => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
      >
        {[0.25, 0.5, 0.75].map(ratio => (
          <line key={ratio} x1={PAD} x2={WIDTH - PAD} y1={PAD + ratio * (HEIGHT - 2 * PAD)} y2={PAD + ratio * (HEIGHT - 2 * PAD)} stroke="var(--oc-border)" strokeWidth="1" />
        ))}
        {zero && <line x1={PAD} x2={WIDTH - PAD} y1={y(0)} y2={y(0)} stroke="var(--oc-text-secondary)" strokeDasharray="6 6" strokeWidth="1.5" />}
        {b && pieces(b, x, y).map((path, index) => <path key={`b${index}`} d={path} fill="none" stroke="var(--oc-chart-2)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />)}
        {pieces(a, x, y).map((path, index) => <path key={`a${index}`} d={path} fill="none" stroke="var(--oc-chart-1)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />)}
        {at != null && (
          <>
            <line x1={x(at)} x2={x(at)} y1={PAD} y2={HEIGHT - PAD} stroke="var(--oc-text-secondary)" strokeWidth="1" />
            {valueB != null && <circle cx={x(at)} cy={y(valueB)} r="5" fill="var(--oc-chart-2)" stroke="var(--oc-surface)" strokeWidth="2" />}
            {valueA != null && <circle cx={x(at)} cy={y(valueA)} r="5" fill="var(--oc-chart-1)" stroke="var(--oc-surface)" strokeWidth="2" />}
          </>
        )}
      </svg>
      <div className="flex justify-between text-[13px] tabular-nums text-[var(--oc-muted)]">
        <span>km 0</span>
        <span>km {km[km.length - 1].toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-text-secondary)]">
        <span className="inline-flex items-center gap-1.5"><span className="h-[3px] w-4 rounded-full bg-[var(--oc-chart-1)]" aria-hidden />{labels[0]}</span>
        {b && labels[1] && <span className="inline-flex items-center gap-1.5"><span className="h-[3px] w-4 rounded-full bg-[var(--oc-chart-2)]" aria-hidden />{labels[1]}</span>}
      </div>
    </figure>
  )
}
