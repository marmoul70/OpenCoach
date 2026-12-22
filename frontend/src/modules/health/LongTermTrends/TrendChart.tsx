/**
 * Petit graphique hebdomadaire : courbes ou barres sur un seul axe,
 * curseur et infobulle au survol (ou au toucher).
 */

import { useId, useMemo, useState } from 'react'

import { areaPath, roundedBar, segments, smoothPath } from '../../../components/charts/paths'

import { formatWeek } from './trendsApi'


export interface TrendSeries {
  key: string
  label: string
  values: (number | null)[]
  color: string
}

const WIDTH = 600
const HEIGHT = 150
const PAD = 6


export function TrendChart({
  weeks,
  series,
  kind = 'line',
  format,
  invert = false,
  details,
  ariaLabel,
  pointTitle = week => `Semaine du ${formatWeek(week)}`,
  domain,
  irregular = false,
  highlightLast = false,
  average,
  area = true,
}: {
  weeks: string[]
  series: TrendSeries[]
  kind?: 'line' | 'bar'
  format: (value: number) => string
  /** Axe inversé : une valeur plus basse est dessinée plus haut (allure). */
  invert?: boolean
  /** Lignes supplémentaires de l'infobulle pour une semaine. */
  details?: (index: number) => string[]
  ariaLabel: string
  /** Titre de l'infobulle pour un point (par défaut « Semaine du … »). */
  pointTitle?: (point: string) => string
  /** Échelle fixe [bas, haut] (ex. notes de 1 à 5) au lieu de l'étendue des valeurs. */
  domain?: [number, number]
  /** Points à dates irrégulières, sur plusieurs années : repères espacés, avec l'année. */
  irregular?: boolean
  /** Barres : la dernière (semaine en cours) en couleur, les autres en neutre. */
  highlightLast?: boolean
  /** Ligne de moyenne en pointillés, avec son libellé. */
  average?: { value: number, label: string }
  /** Courbes : aire en dégradé sous la première série. */
  area?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  const scale = useMemo(() => {
    const values = series.flatMap(item => item.values).filter((value): value is number => value !== null)
    if (values.length === 0) return null
    let low = domain ? domain[0] : kind === 'bar' ? 0 : Math.min(...values)
    let high = domain ? domain[1] : Math.max(...values)
    if (high === low) {
      high += 1
      low = kind === 'bar' ? 0 : low - 1
    }
    const margin = kind === 'bar' ? 0 : (high - low) * (domain ? 0.08 : 0.12)
    low -= margin
    high += margin
    const y = (value: number) => {
      const share = (value - low) / (high - low)
      return PAD + (invert ? share : 1 - share) * (HEIGHT - PAD * 2)
    }
    const ticks = [high - margin, (high + low) / 2, low + (kind === 'bar' ? 0 : margin)]
    return { y, ticks }
  }, [series, kind, invert, domain])

  const count = weeks.length
  const step = WIDTH / count
  const x = (index: number) => step * index + step / 2

  if (!scale) {
    return <p className="py-8 text-center text-[13px] text-[var(--oc-muted)]">Pas encore de données.</p>
  }

  let lastLabel = -Infinity
  const candidates = weeks
    .map((week, index) => ({ week, index }))
    .filter(({ week, index }) => index === 0 || week.slice(5, 7) !== weeks[index - 1].slice(5, 7))
    // Sur 12 mois, un mois sur deux ; sur 2 ans, janvier et juillet ; au-delà, l'année en janvier.
    .filter(({ week, index }, position) => {
      if (irregular) {
        if ((index - lastLabel) / count < 0.25 || index / count > 0.85) return false
        lastLabel = index
        return true
      }
      if (count <= 30) return true
      if (count <= 60) return position % 2 === 0
      return (count <= 110 ? ['01', '07'] : ['01']).includes(week.slice(5, 7))
    })
  // Deux repères trop proches se chevauchent (« juin » puis « juil. » une
  // semaine plus tard) : le mois entier l'emporte sur le début de période.
  const minGap = Math.max(2, count * 0.1)
  const months: typeof candidates = []
  for (const tick of candidates) {
    const previous = months[months.length - 1]
    if (previous && tick.index - previous.index < minGap) {
      if (previous.index === 0) months[months.length - 1] = tick
      continue
    }
    months.push(tick)
  }

  function pointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const share = (event.clientX - box.left) / box.width
    setHover(Math.max(0, Math.min(count - 1, Math.floor(share * count))))
  }

  const hoverLeft = hover === null ? 0 : (x(hover) / WIDTH) * 100

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative h-[150px] flex-1" onPointerMove={pointer} onPointerDown={pointer} onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={ariaLabel}>
            {scale.ticks.map(tick => (
              <line
                key={tick}
                x1={0}
                x2={WIDTH}
                y1={scale.y(tick)}
                y2={scale.y(tick)}
                stroke="var(--oc-border)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {kind === 'line' && area && series[0] && (
              <>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={series[0].color} stopOpacity="0.16" />
                    <stop offset="1" stopColor={series[0].color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                {segments(series[0].values).map(part => (
                  <path
                    key={part.start}
                    d={areaPath(part.values.map((value, offset) => [x(part.start + offset), scale.y(value)] as const), HEIGHT - PAD)}
                    fill={`url(#${gradientId})`}
                  />
                ))}
              </>
            )}

            {kind === 'bar' && series[0].values.map((value, index) => {
              if (value === null || value <= 0) return null
              const top = scale.y(value)
              const width = Math.max(2, step - 4)
              const last = index === series[0].values.length - 1
              const fill = highlightLast ? (last ? 'var(--oc-accent)' : 'var(--oc-neutral-mark)') : series[0].color
              return (
                <path
                  key={index}
                  d={roundedBar(x(index) - width / 2, top, width, HEIGHT - PAD, 4)}
                  fill={fill}
                  opacity={hover === null || hover === index ? 1 : 0.45}
                />
              )
            })}

            {average && (
              <line
                x1={0}
                x2={WIDTH}
                y1={scale.y(average.value)}
                y2={scale.y(average.value)}
                stroke="var(--oc-text)"
                strokeOpacity={0.4}
                strokeWidth={1.5}
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {kind === 'line' && series.map(item => (
              <g key={item.key}>
                {segments(item.values).filter(part => part.values.length > 1).map(part => (
                  <path
                    key={part.start}
                    d={smoothPath(part.values.map((value, offset) => [x(part.start + offset), scale.y(value)] as const))}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            ))}

            {kind === 'line' && series.map(item => item.values.map((value, index) => {
              // Semaine isolée (sans voisine) : un point, sinon invisible.
              const isolated = value !== null
                && (index === 0 || item.values[index - 1] === null)
                && (index === item.values.length - 1 || item.values[index + 1] === null)
              return isolated ? (
                <line
                  key={`${item.key}-${index}`}
                  x1={x(index)}
                  x2={x(index)}
                  y1={scale.y(value)}
                  y2={scale.y(value)}
                  stroke={item.color}
                  strokeWidth={6}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null
            }))}

            {hover !== null && (
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={0}
                y2={HEIGHT}
                stroke="var(--oc-muted)"
                strokeWidth={1}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {average && (
            <span
              className="pointer-events-none absolute left-1 -translate-y-[calc(100%+2px)] rounded-[6px] bg-[var(--oc-surface)] px-1.5 text-[13px] font-medium text-[var(--oc-text-secondary)] shadow-sm"
              style={{ top: `${(scale.y(average.value) / HEIGHT) * 100}%` }}
            >
              {average.label}
            </span>
          )}

          {kind === 'line' && hover !== null && series.map(item => {
            const value = item.values[hover]
            if (value === null) return null
            return (
              <span
                key={item.key}
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--oc-surface)]"
                style={{ left: `${hoverLeft}%`, top: `${(scale.y(value) / HEIGHT) * 100}%`, background: item.color }}
              />
            )
          })}

          {hover !== null && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 min-w-[140px] rounded-[12px] bg-[var(--oc-nav-bg)] px-3 py-2 text-[13px] text-white shadow-[0_10px_28px_rgba(15,23,42,0.28)] ring-1 ring-white/10"
              style={hoverLeft > 55 ? { right: `${100 - hoverLeft + 2}%` } : { left: `${hoverLeft + 2}%` }}
            >
              <p className="font-semibold text-white/70">{pointTitle(weeks[hover])}</p>
              {series.map(item => (
                <p key={item.key} className="flex items-center gap-1.5 font-semibold text-white">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} />
                  {item.label} : {item.values[hover] === null ? '—' : format(item.values[hover]!)}
                </p>
              ))}
              {details?.(hover).map(line => (
                <p key={line} className="text-white/70">{line}</p>
              ))}
            </div>
          )}
        </div>

        <div className="flex h-[150px] w-[44px] shrink-0 flex-col justify-between text-right text-[13px] tabular-nums text-[var(--oc-muted)]">
          {(invert ? [...scale.ticks].reverse() : scale.ticks).map(tick => (
            <span key={tick} className="leading-none">{format(tick)}</span>
          ))}
        </div>
      </div>

      <div className="relative mr-[52px] mt-1 h-[18px] text-[13px] text-[var(--oc-muted)]">
        {months.map(({ week, index }) => (
          <span
            key={week}
            className="absolute whitespace-nowrap"
            style={{ left: `${(index / count) * 100}%` }}
          >
            {count > 110
              ? week.slice(0, 4)
              : new Date(`${week}T12:00:00`).toLocaleDateString('fr-FR', count > 60 || irregular ? { month: 'short', year: '2-digit' } : { month: 'short' })}
          </span>
        ))}
      </div>
    </div>
  )
}
