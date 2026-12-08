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

import {
  SessionGuidancePanel,
} from '../SessionGuidancePanel'

import {
  formatTrainingIntensity,
} from '../intensity'

import {
  estimateSessionDistance,
  formatHeartRateZone,
  formatSessionType,
  formatNumber,
} from './utils'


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


export function TrainingGuidanceContent({
  loading,
  guidance,
  error,
}: {
  loading: boolean
  guidance: SessionGuidance | null
  error: string | null
}) {
  if (loading) {
    return (
      <SectionLoader />
    )
  }

  if (guidance) {
    return (
      <SessionGuidancePanel
        guidance={guidance}
      />
    )
  }

  if (error) {
    return (
      <div
        className="
          rounded-[10px]
          border
          border-amber-500/20
          bg-amber-500/[0.05]
          px-3
          py-2.5
          text-[13px]
          leading-5
          text-amber-700
          dark:border-amber-400/20
          dark:bg-amber-400/[0.055]
          dark:text-amber-300
        "
      >
        {error}
      </div>
    )
  }

  return null
}


export function SessionSummary({
  session,
  guidance,
}: {
  session: TrainingSession
  guidance: SessionGuidance | null
}) {
  const estimatedDistance =
    estimateSessionDistance(
      session.durationMinutes,
      guidance,
    )

  const distanceLabel =
    session.distanceKm !== undefined
      ? `${
          formatNumber(
            session.distanceKm,
          )
        } km`
      : (
          estimatedDistance
            ? `≈ ${estimatedDistance}`
            : '—'
        )

  return (
    <div
      className="
        mt-3
        grid
        grid-cols-2
        overflow-hidden
        training-session-summary
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
       
       
      "
    >
      <SessionMetric
        value={
          session.type === 'rest'
            ? 'Repos'
            : `${session.durationMinutes} min`
        }
        label="Durée"
      />

      <SessionMetric
        value={
          distanceLabel
        }
        label="Distance"
        left
      />

      <SessionMetric
        value={
          session.intensity
            ? formatTrainingIntensity(
                session.intensity,
              )
            : formatSessionType(
                session.type,
              )
        }
        label="Intensité"
        top
      />

      <SessionMetric
        value={
          session.heartRateZone
            ? formatHeartRateZone(
                session.heartRateZone,
              )
            : '—'
        }
        label="Zone FC"
        left
        top
      />

      {session.elevationGainM !== undefined && (
        <div
          className="
            col-span-2
            border-t
            border-[var(--oc-border)]
           
          "
        >
          <SessionMetric
            value={
              `+${
                Math.round(
                  session.elevationGainM,
                )
              } m`
            }
            label="Dénivelé positif"
          />
        </div>
      )}
    </div>
  )
}


function SessionMetric({
  value,
  label,
  left = false,
  top = false,
}: {
  value: string
  label: string
  left?: boolean
  top?: boolean
}) {
  return (
    <div
      className={[
        (
          'training-session-metric '
          + 'flex min-h-[58px] flex-col '
          + 'items-center justify-center '
          + 'px-2.5 py-2 text-center'
        ),
        left
          ? (
              'border-l border-[var(--oc-border)] '
              + ''
            )
          : '',
        top
          ? (
              'border-t border-[var(--oc-border)] '
              + ''
            )
          : '',
      ].join(' ')}
    >
      <p
        className="
          training-session-metric__value
          text-[14px]
          font-semibold
          leading-tight
          text-[var(--oc-text)]
         
        "
      >
        {value}
      </p>

      <p
        className="
          training-session-metric__label
          mt-0.5
          text-[13px]
          font-semibold
                              text-[var(--oc-muted)]
         
        "
      >
        {label}
      </p>
    </div>
  )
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
          text-[8.5px]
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
          border-rose-500/20
          bg-rose-500/[0.08]
          px-2
          py-0.5
          text-[13px]
          font-semibold
          text-rose-600
          dark:text-rose-400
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
        border-amber-500/20
        bg-amber-500/[0.08]
        px-2
        py-0.5
        text-[13px]
        font-semibold
        text-amber-600
        dark:text-amber-400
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
                  + 'text-amber-600 dark:text-amber-400'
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
