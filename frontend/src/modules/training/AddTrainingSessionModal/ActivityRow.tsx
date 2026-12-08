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
        hover:border-[var(--oc-success)]/30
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
              bg-[var(--oc-success-soft)]
              text-[var(--oc-success)]
             
             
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
                  text-[13px]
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
            border-[var(--oc-success)]/30
            bg-[var(--oc-success-soft)]
            px-2.5
            text-[13px]
            font-semibold
            text-[var(--oc-success)]
            transition
            hover:border-[var(--oc-success)]/30
            hover:bg-[var(--oc-success-soft)]
            disabled:pointer-events-none
            disabled:opacity-45
           
           
           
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
            text-[13px]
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
