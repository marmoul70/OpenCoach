import {
  Watch,
} from 'lucide-react'

import type {
  TrainingSession,
} from '../types'

import {
  TrainingSessionActions,
} from '../TrainingSessionActions'

import {
  StatusBadge,
} from './parts'

import {
  formatSportType,
  formatDate,
} from './utils'


export function SessionHeader({
  session,
  onRealized,
  onSkipped,
  onMoved,
}: {
  session: TrainingSession
  onRealized: () => void
  onSkipped?: () => Promise<void>
  onMoved?: (
    targetDate: string,
  ) => Promise<void>
}) {
  return (
    <div
      className="
        flex
        items-start
        justify-between
        gap-3
      "
    >
      <div
        className="
          flex
          flex-wrap
          items-center
          gap-1.5
        "
      >
        <span
          className="
            text-[13px]
            font-medium
            text-[var(--oc-muted)]
           
          "
        >
          {formatDate(
            session.date,
          )}
        </span>

        <span
          className="
            text-[var(--oc-muted-soft)]
           
          "
        >
          ·
        </span>

        <span
          className="
            text-[13px]
            text-[var(--oc-muted)]
           
          "
        >
          {formatSportType(
            session.sportType,
          )}
        </span>

        {session.type === 'supplementary' && (
          <span
            className="
              rounded-full
              border
              border-[var(--oc-border)]
              px-1.5
              py-0.5
              text-[13px]
              font-semibold
              text-[var(--oc-muted)]
             
             
            "
          >
            Supplémentaire
          </span>
        )}
      </div>

      <div
        className="
          flex
          shrink-0
          items-center
          gap-1.5
        "
      >
        <StatusBadge
          status={
            session.status
          }
        />

        {session.corosSyncStatus === 'synced' && (
          <span
            title="Séance synchronisée avec COROS"
            aria-label="Synchronisée avec COROS"
            className="
              inline-flex items-center gap-1
              rounded-full border border-sky-500/20
              bg-sky-500/[0.07] px-1.5 py-0.5
              text-[13px] font-semibold text-sky-700
              dark:text-sky-300
            "
          >
            <Watch className="h-3 w-3" />
            COROS
          </span>
        )}

        {(
          onSkipped
          && onMoved
        ) && (
          <TrainingSessionActions
            session={session}
            compact
            onRealized={onRealized}
            onSkipped={onSkipped}
            onMoved={onMoved}
          />
        )}
      </div>
    </div>
  )
}
