import type { ReactNode } from 'react'

import {
  Check,
  Star,
  X,
} from 'lucide-react'

import type {
  TrainingSession,
} from '../types'

import type {
  SessionGuidance,
} from '../sessionGuidanceApi'


export function SectionLoader() {
  return (
    <div
      className="
        flex
        min-h-20
        items-center
        justify-center
      "
    >
      <span
        className="
          size-4
          animate-spin
          rounded-full
          border-2
          border-[var(--oc-border)]
          border-t-[var(--oc-accent)]
          dark:border-t-[var(--oc-accent)]
        "
      />
    </div>
  )
}


/** Chargement, erreur, puis le contenu une fois les consignes arrivées. */
export function GuidanceState({
  loading,
  guidance,
  error,
  children,
}: {
  loading: boolean
  guidance: SessionGuidance | null
  error: string | null
  children: (guidance: SessionGuidance) => ReactNode
}) {
  if (loading) {
    return (
      <SectionLoader />
    )
  }

  if (guidance) {
    return children(guidance)
  }

  if (error) {
    return (
      <div
        className="
          rounded-[10px]
          border
          border-[var(--oc-warning)]/30
          bg-[var(--oc-warning-soft)]
          px-3
          py-2.5
          text-[13px]
          leading-5
          text-[var(--oc-warning)]
        "
      >
        {error}
      </div>
    )
  }

  return null
}


export function ActivityMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div
      className="
        inline-flex
        items-center
        gap-1.5
        whitespace-nowrap
      "
    >
      <span
        className="
          rounded-[5px]
          bg-[var(--oc-surface-muted)]
          px-1.5
          py-0.5
          text-[13px]
          font-bold
                              text-[var(--oc-muted)]
        "
      >
        {label}
      </span>

      <span
        className="
          text-[13px]
          font-semibold
          text-[var(--oc-text-secondary)]
        "
      >
        {value}
      </span>
    </div>
  )
}


export function StatusBadge({
  status,
}: {
  status:
    TrainingSession['status']
}) {
  if (
    status === 'completed'
  ) {
    return (
      <span
        className="
          inline-flex
          items-center
          gap-1
          rounded-full
          border
          border-[var(--oc-success)]/30
          bg-[var(--oc-success-soft)]
          px-2
          py-0.5
          text-[13px]
          font-semibold
          text-[var(--oc-success)]
        "
      >
        <Check
          size={12}
        />

        Réalisée
      </span>
    )
  }

  if (
    status === 'skipped'
  ) {
    return (
      <span
        className="
          inline-flex
          items-center
          gap-1
          rounded-full
          border
          border-[var(--oc-danger)]/30
          bg-[var(--oc-danger-soft)]
          px-2
          py-0.5
          text-[13px]
          font-semibold
          text-[var(--oc-danger)]
        "
      >
        <X
          size={12}
        />

        Non réalisée
      </span>
    )
  }

  return (
    <span
      className="
        inline-flex
        items-center
        rounded-full
        border
        border-[var(--oc-warning)]/30
        bg-[var(--oc-warning-soft)]
        px-2
        py-0.5
        text-[13px]
        font-semibold
        text-[var(--oc-warning)]
      "
    >
      À faire
    </span>
  )
}


export function FeelStars({
  feel,
}: {
  feel: number
}) {
  const normalizedFeel =
    Math.min(
      5,
      Math.max(
        1,
        Math.round(
          feel,
        ),
      ),
    )

  const stars =
    6 - normalizedFeel

  return (
    <div
      className="
        flex items-center
        gap-0.5
      "
      aria-label={
        `${stars} étoiles sur 5`
      }
    >
      {Array.from(
        {
          length: 5,
        },
        (
          _,
          index,
        ) => (
          <Star
            key={index}
            className={[
              'h-3.5 w-3.5',
              index < stars
                ? (
                  'fill-current '
                  + 'text-[var(--oc-warning)] '
                )
                : (
                  'text-[var(--oc-muted-soft)]'
                ),
            ].join(' ')}
          />
        ),
      )}
    </div>
  )
}
