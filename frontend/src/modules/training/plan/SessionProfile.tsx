/** Profil d'une séance : un bloc par étape, plus haut et plus chaud quand l'intensité monte. */

import { useMemo } from 'react'

import { SeriesBlocks } from '../../today/SeriesBlocks'
import { isNonCardioSession, zoneColor, type Zone } from '../../today/zones'
import type { TrainingSession } from '../types'

import { profileSegments } from './sessionShape'

const ZONE_HEIGHT: Record<Zone, number> = { 1: 30, 2: 46, 3: 64, 4: 86, 5: 100 }

export function SessionProfile({ session, height, className = '' }: {
  session: TrainingSession
  height: number
  className?: string
}) {
  const segments = useMemo(() => profileSegments(session), [session])
  if (isNonCardioSession(session)) return <SeriesBlocks session={session} size={Math.min(14, Math.round(height * 0.6))} className={className} />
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
