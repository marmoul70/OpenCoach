/**
 * Dessin d'une séance sans cardio, le même partout : une case grise par série,
 * regroupées par exercice. Sans exercices détaillés (yoga…), une barre grise.
 */

import { NON_CARDIO_COLOR, seriesOf } from './zones'
import type { TrainingSession } from '../training/types'

export function SeriesBlocks({ session, size, className = '' }: {
  session: Pick<TrainingSession, 'description' | 'prescription' | 'status'>
  /** Côté d'une case, en pixels (elles rétrécissent si la place manque). */
  size: number
  className?: string
}) {
  const series = seriesOf(session)
  const total = series.reduce((sum, count) => sum + count, 0)
  const faded = session.status === 'skipped' ? 'opacity-35' : ''
  const radius = Math.max(2, Math.min(4, size / 4))

  if (!total) {
    return (
      <span role="img" aria-label="Séance sans cardio" className={`flex items-center ${faded} ${className}`} style={{ height: size }}>
        <span className="h-full w-full" style={{ borderRadius: radius, background: NON_CARDIO_COLOR }} />
      </span>
    )
  }

  // Espaces serrés : dans une case du Plan, 16 séries doivent rester des carrés.
  const gap = size >= 10 && total <= 12 ? 3 : 2
  return (
    <span
      role="img"
      aria-label={`${total} séries, ${series.length} exercice${series.length > 1 ? 's' : ''}`}
      className={`flex items-center ${faded} ${className}`}
      style={{ height: size, gap: gap + 3 }}
    >
      {series.map((count, exercise) => (
        <span key={exercise} className="flex min-w-0 items-center" style={{ gap }}>
          {Array.from({ length: count }, (_, index) => (
            <span
              key={index}
              data-series=""
              className="min-w-[3px] shrink"
              style={{ width: size, aspectRatio: '1', borderRadius: radius, background: NON_CARDIO_COLOR }}
            />
          ))}
        </span>
      ))}
    </span>
  )
}
