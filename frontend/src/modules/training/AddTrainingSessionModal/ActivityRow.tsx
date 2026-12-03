import {
  Dumbbell,
  LoaderCircle,
  Plus,
} from 'lucide-react'

import type {
  TrainingAvailableActivity,
} from '../types'

import {
  formatActivityTime,
  formatActivitySummary,
} from './utils'


interface ActivityRowProps {
  activity:
    TrainingAvailableActivity
  submitting: boolean

  onAdd: (
    activity:
      TrainingAvailableActivity,
  ) => Promise<void>
}


export function ActivityRow({
  activity,
  submitting,
  onAdd,
}: ActivityRowProps) {
  return (
    <div
      className="
        rounded-[11px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        px-3
        py-3
        transition
        hover:border-emerald-500/20
        hover:shadow-[0_3px_12px_rgba(15,23,42,0.035)]
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]/[0.025]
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
        <div
          className="
            flex
            min-w-0
            items-start
            gap-2.5
          "
        >
          <div
            className="
              flex
              h-8
              w-8
              shrink-0
              items-center
              justify-center
              rounded-[9px]
              bg-emerald-500/[0.07]
              text-emerald-600
              dark:bg-emerald-400/[0.07]
              dark:text-emerald-400
            "
          >
            <Dumbbell className="h-3.5 w-3.5" />
          </div>

          <div className="min-w-0">
            <p
              className="
                truncate
                text-[12.5px]
                font-semibold
                text-[var(--oc-text)]
                text-[var(--oc-text)]
              "
            >
              {activity.name}
            </p>

            {activity.startAtLocal && (
              <p
                className="
                  mt-0.5
                  text-[9.5px]
                  font-medium
                  text-[var(--oc-muted)]
                  text-[var(--oc-muted)]
                "
              >
                {formatActivityTime(
                  activity.startAtLocal,
                )}
              </p>
            )}
          </div>
        </div>


        <button
          type="button"
          disabled={submitting}
          onClick={() =>
            void onAdd(
              activity,
            )
          }
          className="
            inline-flex
            h-8
            shrink-0
            items-center
            justify-center
            gap-1.5
            rounded-[8px]
            border
            border-emerald-500/25
            bg-emerald-500/[0.06]
            px-2.5
            text-[10px]
            font-semibold
            text-emerald-700
            transition
            hover:border-emerald-500/40
            hover:bg-emerald-500/[0.10]
            disabled:pointer-events-none
            disabled:opacity-45
            dark:border-emerald-400/20
            dark:bg-emerald-400/[0.06]
            dark:text-emerald-400
          "
        >
          {submitting ? (
            <LoaderCircle
              className="
                h-3.5
                w-3.5
                animate-spin
              "
            />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}

          Ajouter
        </button>
      </div>


      <div
        className="
          mt-2
          border-t
          border-[var(--oc-border)]
          pt-2
          border-[var(--oc-border)]
        "
      >
        <p
          className="
            text-[10.5px]
            leading-4
            text-[var(--oc-muted)]
            text-[var(--oc-muted)]
          "
        >
          {formatActivitySummary(
            activity,
          )}
        </p>
      </div>
    </div>
  )
}
