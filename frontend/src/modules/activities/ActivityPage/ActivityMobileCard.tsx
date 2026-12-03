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
  MobileMetric,
  SportPill,
} from './parts'


export function ActivityMobileCard({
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
    <article
      className="
        px-4
        py-4
      "
    >
      <div
        className="
          flex
          items-start
          justify-between
          gap-3
        "
      >
        <div className="min-w-0">
          <div
            className="
              flex
              flex-wrap
              items-center
              gap-2
            "
          >
            <p
              className="
                text-[9px]
                font-bold
                uppercase
                tracking-[0.08em]
                text-[var(--oc-muted-soft)]
                dark:text-[var(--oc-muted)]
              "
            >
              {
                formatDate(
                  activity.start_at_local
                  ?? activity.start_at,
                )
              }
              {' · '}
              {
                formatTime(
                  activity.start_at_local
                  ?? activity.start_at,
                )
              }
            </p>

            <SportPill
              sport={
                activity.sport_type
              }
            />
          </div>

          <h2
            className="
              mt-2
              truncate
              text-[15px]
              font-semibold
              tracking-[-0.02em]
              text-[var(--oc-text)]
              dark:text-[var(--oc-muted-soft)]
            "
          >
            {activity.name}
          </h2>

          <p
            className="
              mt-0.5
              text-[9.5px]
              text-[var(--oc-muted-soft)]
            "
          >
            {activity.provider}
          </p>
        </div>
      </div>


      <div
        className="
          mt-3
          grid
          grid-cols-2
          gap-x-5
          gap-y-3
          rounded-[10px]
          bg-[var(--oc-surface-muted)]
          px-3
          py-3
          dark:bg-[var(--oc-surface)]/[0.022]
        "
      >
        <MobileMetric
          label="Distance"
          value={
            formatDistance(
              activity.distance_m,
            )
          }
        />

        <MobileMetric
          label="Durée"
          value={
            formatDuration(
              activity.moving_time_seconds
              ?? activity.elapsed_time_seconds,
            )
          }
        />

        <MobileMetric
          label="Allure"
          value={
            formatPace(
              activity.distance_m,
              activity.moving_time_seconds,
            )
          }
        />

        <MobileMetric
          label="Dénivelé"
          value={
            formatElevation(
              activity.elevation_gain_m,
            )
          }
        />
      </div>


      <div
        className="
          mt-3
          flex
          items-center
          justify-between
          gap-3
        "
      >
        <button
          type="button"
          onClick={() => onOpenActivity(activity)}
          className="rounded-lg border border-emerald-500/25 px-3 py-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400"
        >
          Voir le détail
        </button>
        <div>
          <p
            className="
              text-[8px]
              font-semibold
              uppercase
              tracking-[0.07em]
              text-[var(--oc-muted-soft)]
            "
          >
            Séance Coach
          </p>

          <p
            className={[
              (
                'mt-0.5 text-[10px] '
                + 'font-medium'
              ),
              session
                ? (
                    'text-emerald-600 '
                    + 'dark:text-emerald-400'
                  )
                : (
                    'text-[var(--oc-muted-soft)] '
                    + 'dark:text-[var(--oc-muted)]'
                  ),
            ].join(' ')}
          >
            {
              session
                ? 'Associée'
                : 'Non associée'
            }
          </p>
        </div>


        {session && (
          <button
            type="button"
            onClick={() =>
              onOpenSession(
                session.id,
              )
            }
            className="
              inline-flex
              h-8
              items-center
              justify-center
              rounded-[8px]
              border
              border-emerald-500/25
              bg-emerald-500/[0.07]
              px-3
              text-[10px]
              font-semibold
              text-emerald-700
              transition
              active:scale-[0.98]
              dark:text-emerald-400
            "
          >
            Voir la séance
            <span className="ml-1.5">
              →
            </span>
          </button>
        )}
      </div>
    </article>
  )
}
