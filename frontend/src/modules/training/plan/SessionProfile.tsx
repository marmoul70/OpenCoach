/** Profil d'une séance : un bloc par étape, plus haut et plus chaud quand l'intensité monte. */

import { useMemo } from 'react'

import { zoneColor, type Zone } from '../../today/zones'
import type { TrainingSession } from '../types'

import { profileSegments } from './sessionShape'

const ZONE_HEIGHT: Record<Zone, number> = { 1: 30, 2: 46, 3: 64, 4: 86, 5: 100 }

export function SessionProfile({ session, height, className = '' }: {
  session: TrainingSession
  height: number
  className?: string
}) {
  const segments = useMemo(() => profileSegments(session), [session])
  if (isStrength(session)) return <StrengthProfile skipped={session.status === 'skipped'} height={height} className={className} />
  const gap = segments.length > 24 ? 0.5 : segments.length > 10 ? 1.5 : 3

  return (
    <span
      role="img"
      aria-label="Profil d’intensité de la séance"
      className={`flex items-end ${session.status === 'skipped' ? 'opacity-35' : ''} ${className}`}
      style={{ height, gap }}
    >
      {segments.map((segment, index) => (
        <span
          key={index}
          className="min-w-[1px]"
          style={{
            flex: `${segment.minutes} 1 0`,
            height: `${ZONE_HEIGHT[segment.zone] + (segment.raised ? 18 : 0)}%`,
            borderRadius: segments.length > 10 ? 1.5 : Math.min(5, height / 9),
            background: zoneColor(segment.zone),
          }}
        />
      ))}
    </span>
  )
}


/** Renforcement : pas d'allure ni de zone à montrer, des séries (blocs neutres). */
export function isStrength(session: TrainingSession): boolean {
  return session.type.startsWith('strength') || /strength|renfo/i.test(session.sportType ?? '')
}

function StrengthProfile({ skipped, height, className }: { skipped: boolean, height: number, className: string }) {
  return (
    <span
      role="img"
      aria-label="Séance de renforcement : des séries"
      className={`flex items-end ${skipped ? 'opacity-35' : ''} ${className}`}
      style={{ height, gap: 3 }}
    >
      {[52, 70, 52, 70, 52].map((size, index) => (
        <span
          key={index}
          className="min-w-[1px]"
          style={{ flex: '1 1 0', height: `${size}%`, borderRadius: Math.min(5, height / 9), background: 'var(--oc-neutral-mark)' }}
        />
      ))}
    </span>
  )
}
