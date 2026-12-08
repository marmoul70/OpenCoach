/**
 * Vignette d'une sortie : le tracé GPS quand il existe, sinon le profil de
 * fréquence cardiaque, sinon l'icône du sport.
 */

import type {
  ActivityPreview,
} from '../../../core/activities'

import {
  SPORT_COLORS,
  SPORT_ICONS,
  type SportFamily,
} from './sport'


export function ActivityThumb({
  preview,
  family,
}: {
  preview?: ActivityPreview
  family: SportFamily
}) {
  const color = SPORT_COLORS[family]
  const Icon = SPORT_ICONS[family]

  const frame = `
    relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden
    rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)]
    sm:h-[76px] sm:w-[76px]
  `

  if (preview?.track && preview.track.length > 1) {
    return (
      <div className={frame} data-thumb="track">
        <svg viewBox="-12 -12 124 124" className="h-full w-full" aria-hidden="true">
          <polyline
            points={preview.track.map(([x, y]) => `${x},${y}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={preview.track[0][0]} cy={preview.track[0][1]} r={7} fill="var(--oc-surface)" stroke={color} strokeWidth={4} />
        </svg>
      </div>
    )
  }

  if (preview?.heart_rate && preview.heart_rate.length > 1) {
    const values = preview.heart_rate
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = Math.max(max - min, 10)
    const step = 100 / (values.length - 1)
    const line = values
      .map((value, index) => `${(index * step).toFixed(1)},${(88 - ((value - min) / range) * 64).toFixed(1)}`)
      .join(' ')

    return (
      <div className={frame} data-thumb="heart-rate">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
          <polygon points={`0,100 ${line} 100,100`} fill={color} opacity={0.16} />
          <polyline
            points={line}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <Icon className="absolute left-2 top-2 h-3.5 w-3.5" style={{ color }} aria-hidden="true" />
      </div>
    )
  }

  return (
    <div className={frame} data-thumb="icon">
      <Icon className="h-7 w-7" style={{ color }} aria-hidden="true" />
    </div>
  )
}
