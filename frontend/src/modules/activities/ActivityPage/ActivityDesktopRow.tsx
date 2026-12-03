import {
  Eye,
} from 'lucide-react'

import {
  type ActivitySummary,
} from '../../../core/activities'

import type {
  TrainingSession,
} from '../../training/types'

import {
  formatDate,
  formatTime,
  formatDistance,
  formatDuration,
  formatPace,
  formatElevation,
} from './utils'

import {
  ActivityNumberCell,
  SportPill,
} from './parts'


export function ActivityDesktopRow({
  activity,
  session,
  onOpenSession,
  onOpenActivity,
}: {
  activity: ActivitySummary
  session?: TrainingSession
  onOpenSession: (
    sessionId: string,
  ) => void
  onOpenActivity: (activity: ActivitySummary) => void
}) {
  return (
    <tr
      onClick={() => onOpenActivity(activity)}
      aria-label={`Ouvrir le détail de ${activity.name}`}
      className="
        group
        cursor-pointer
        border-b
        border-[var(--oc-border)]
        transition-colors
        last:border-b-0
        hover:bg-[var(--oc-surface-hover)]
        dark:border-[var(--oc-border)]
        dark:hover:bg-[var(--oc-surface)]/[0.018]
      "
    >
      <td
        className="
          whitespace-nowrap
          px-3
          py-3
        "
      >
        <p
          className="
            text-[11px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {
            formatDate(
              activity.start_at_local
              ?? activity.start_at,
            )
          }
        </p>

        <p
          className="
            mt-0.5
            text-[9px]
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          {
            formatTime(
              activity.start_at_local
              ?? activity.start_at,
            )
          }
        </p>
      </td>


      <td
        className="
          max-w-[310px]
          px-3
          py-3
        "
      >
        <p
          className="
            truncate
            text-[12px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-muted-soft)]
          "
          title={activity.name}
        >
          {activity.name}
        </p>

        <p
          className="
            mt-0.5
            text-[9px]
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          {activity.provider}
        </p>
      </td>


      <td
        className="
          px-3
          py-3
        "
      >
        <SportPill
          sport={
            activity.sport_type
          }
        />
      </td>


      <ActivityNumberCell>
        {
          formatDistance(
            activity.distance_m,
          )
        }
      </ActivityNumberCell>

      <ActivityNumberCell>
        {
          formatDuration(
            activity.moving_time_seconds
            ?? activity.elapsed_time_seconds,
          )
        }
      </ActivityNumberCell>

      <ActivityNumberCell
        hiddenOnTablet
      >
        {
          formatPace(
            activity.distance_m,
            activity.moving_time_seconds,
          )
        }
      </ActivityNumberCell>

      <ActivityNumberCell
        hiddenOnTablet
      >
        {
          formatElevation(
            activity.elevation_gain_m,
          )
        }
      </ActivityNumberCell>


      <td
        className="
          px-3
          py-3
          text-right
        "
      >
        {session ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onOpenSession(session.id)
            }}
            aria-label="Voir la séance"
            title="Voir la séance"
            className="
              inline-flex
              h-8
              items-center
              justify-center
              rounded-[8px]
              border
              border-emerald-500/25
              bg-emerald-500/[0.06]
              w-8
              px-0
              font-semibold
              text-emerald-700
              transition
              hover:border-emerald-500/40
              hover:bg-emerald-500/[0.10]
              dark:text-emerald-400
            "
          >
            <Eye
              className="
                h-4
                w-4
              "
            />
          </button>
        ) : (
          <span
            className="
              text-[9px]
              font-medium
              text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-text-secondary)]
            "
          >
            Non associée
          </span>
        )}
      </td>
    </tr>
  )
}
