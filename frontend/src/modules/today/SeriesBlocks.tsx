/**
 * Dessin d'une séance sans cardio, le même partout : une case grise par tour, sur toute la largeur
 * (« 3 × 5 exercices » = 3 cases, l'exercice qui a le plus de séries fixe le
 * nombre de tours). Sans exercices détaillés (yoga…), une barre grise.
 */

import { NON_CARDIO_COLOR, roundsOf } from './zones'
import type { TrainingSession } from '../training/types'

export function SeriesBlocks({ session, size, className = '' }: {
  session: Pick<TrainingSession, 'description' | 'prescription' | 'status'>
  /** Hauteur des cases, en pixels. */
  size: number
  className?: string
}) {
  const rounds = roundsOf(session)
  const faded = session.status === 'skipped' ? 'opacity-35' : ''
  const radius = Math.max(2, Math.min(4, size / 4))

  if (!rounds) {
    return (
      <span role="img" aria-label="Séance sans cardio" className={`flex items-center ${faded} ${className}`} style={{ height: size }}>
        <span className="h-full w-full" style={{ borderRadius: radius, background: NON_CARDIO_COLOR }} />
      </span>
    )
  }

  return (
    <span
      role="img"
      aria-label={`${rounds} tour${rounds > 1 ? 's' : ''}`}
      className={`flex w-full items-center ${faded} ${className}`}
      style={{ height: size, gap: 3 }}
    >
      {Array.from({ length: rounds }, (_, index) => (
        <span
          key={index}
          data-series=""
          className="h-full min-w-0 flex-1"
          style={{ borderRadius: radius, background: NON_CARDIO_COLOR }}
        />
      ))}
    </span>
  )
}
