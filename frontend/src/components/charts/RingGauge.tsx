/**
 * Jauge en anneau : piste claire, valeur à bouts ronds, graduations
 * discrètes, contenu libre au centre. `sweep` = 270 (ouvert en bas)
 * ou 360 (anneau complet).
 */

import type { ReactNode } from 'react'

import { arcPath, polar } from './paths'

export function RingGauge({
  value,
  size = 120,
  stroke = 12,
  sweep = 270,
  color = 'var(--oc-accent)',
  track = 'var(--oc-surface-muted)',
  ticks = [],
  label,
  children,
  className = '',
}: {
  /** Part remplie, de 0 à 1. */
  value: number
  size?: number
  stroke?: number
  sweep?: 270 | 360
  color?: string
  track?: string
  /** Graduations (parts de 0 à 1) dessinées à l'extérieur de l'anneau. */
  ticks?: number[]
  /** Texte lu par les lecteurs d'écran ; sans lui, l'anneau est décoratif. */
  label?: string
  children?: ReactNode
  className?: string
}) {
  const share = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
  const center = size / 2
  const tickRoom = ticks.length > 0 ? 7 : 0
  const radius = center - stroke / 2 - tickRoom - 1
  const start = sweep === 360 ? -90 : 135
  const end = start + sweep
  const filledEnd = start + sweep * share
  const circumference = 2 * Math.PI * radius

  return (
    <div className={`shrink-0 ${className || 'relative'}`} style={{ width: size, height: size }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        className="block"
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        {sweep === 360 ? (
          <>
            {/* Anneau complet : des cercles (un arc de 360° ne se dessine pas). */}
            <circle cx={center} cy={center} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
            {share > 0 && (
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeLinecap={share >= 1 ? 'butt' : 'round'}
                strokeDasharray={`${circumference * share} ${circumference}`}
                transform={`rotate(-90 ${center} ${center})`}
              />
            )}
          </>
        ) : (
          <>
            <path d={arcPath(center, center, radius, start, end)} fill="none" stroke={track} strokeWidth={stroke} strokeLinecap="round" />
            {share > 0 && (
              <path d={arcPath(center, center, radius, start, filledEnd)} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
            )}
          </>
        )}
        {ticks.map(tick => {
          const degrees = start + sweep * tick
          const [x1, y1] = polar(center, center, radius + stroke / 2 + 2, degrees)
          const [x2, y2] = polar(center, center, radius + stroke / 2 + tickRoom, degrees)
          return <line key={tick} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--oc-muted-soft)" strokeOpacity={0.6} strokeWidth={1.5} strokeLinecap="round" />
        })}
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      )}
    </div>
  )
}
