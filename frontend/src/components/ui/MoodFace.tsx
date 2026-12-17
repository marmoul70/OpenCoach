/** Visage du ressenti : la bouche suit la note (1 à 5). Décoratif : le texte voisin dit la note. */

import { useId } from 'react'

const TONES = {
  good: ['#7f9dff', '#2e5bff'],
  watch: ['#ffc27a', '#f07b2b'],
  empty: ['#c9d0dc', '#a9b2c2'],
} as const

export function MoodFace({ score, tone = 'good', className = '' }: {
  score: number
  tone?: keyof typeof TONES
  className?: string
}) {
  const id = `mood-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [from, to] = TONES[tone]
  const curve = (score - 3) * 5.2
  const corner = (39 - curve * 0.25).toFixed(1)
  // Grand sourire : les yeux se plissent un peu.
  const eye = score >= 4.4 ? 3.2 : 4.2
  return (
    <svg viewBox="0 0 64 64" className={`block shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill={`url(#${id})`} />
      <ellipse cx="22.5" cy="26" rx="3.4" ry={eye} fill="#fff" />
      <ellipse cx="41.5" cy="26" rx="3.4" ry={eye} fill="#fff" />
      <path d={`M19.5 ${corner} Q32 ${(39 + curve * 1.5).toFixed(1)} 44.5 ${corner}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
