import {
  Link2,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'

import type {
  TrainingAvailableActivity,
} from '../types'

import {
  ActivityRow,
} from './ActivityRow'


interface IntervalsPanelProps {
  activities:
    TrainingAvailableActivity[]
  providerLabel: string
  loading: boolean
  submittingActivityId:
    string | null

  onAdd: (
    activity:
      TrainingAvailableActivity,
  ) => Promise<void>

  onRefresh: () => Promise<void>
}


export function IntervalsPanel({
  activities,
  providerLabel,
  loading,
  submittingActivityId,
  onAdd,
  onRefresh,
}: IntervalsPanelProps) {
  if (loading) {
    return (
      <div
        className="
          flex
          min-h-44
          flex-col
          items-center
          justify-center
          gap-2.5
        "
      >
        <div
          className="
            flex
            h-10
            w-10
            items-center
            justify-center
            rounded-full
            bg-emerald-500/[0.07]
            dark:bg-emerald-400/[0.07]
          "
        >
          <LoaderCircle
            className="
              h-5
              w-5
              animate-spin
              text-emerald-600
              dark:text-emerald-400
            "
          />
        </div>

        <div className="text-center">
          <p
            className="
              text-[11.5px]
              font-semibold
              text-[var(--oc-text-secondary)]
              text-[var(--oc-text-secondary)]
            "
          >
            Recherche des activités
          </p>

          <p
            className="
              mt-0.5
              text-[10px]
              text-[var(--oc-muted)]
              text-[var(--oc-muted)]
            "
          >
            Chargement des activités {providerLabel}
          </p>
        </div>
      </div>
    )
  }


  return (
    <div className="pt-1">
      <div
        className="
          flex
          items-start
          justify-between
          gap-3
        "
      >
        <div>
          <p
            className="
              text-[9px]
              font-bold
              uppercase
              tracking-[0.11em]
              text-emerald-600
              dark:text-emerald-400
            "
          >
            Activités disponibles
          </p>

          <p
            className="
              mt-0.5
              text-[11px]
              text-[var(--oc-muted)]
              text-[var(--oc-muted)]
            "
          >
            Importer une activité déjà réalisée depuis {providerLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            void onRefresh()
          }
          className="
            inline-flex
            h-8
            shrink-0
            items-center
            gap-1.5
            rounded-[8px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            px-2.5
            text-[10px]
            font-semibold
            text-[var(--oc-muted)]
            transition
            hover:border-[var(--oc-border-strong)]
            hover:bg-[var(--oc-surface-hover)]
            hover:text-[var(--oc-text)]
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]/[0.03]
            text-[var(--oc-muted)]
            dark:hover:bg-[var(--oc-surface)]/[0.06]
            dark:hover:text-[var(--oc-text-secondary)]
          "
        >
          <RefreshCw className="h-3 w-3" />

          Actualiser
        </button>
      </div>


      {activities.length === 0 ? (
        <div
          className="
            mt-3
            rounded-[11px]
            border
            border-dashed
            border-[var(--oc-border)]
            bg-[var(--oc-surface-muted)]
            px-4
            py-7
            text-center
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]/[0.018]
          "
        >
          <div
            className="
              mx-auto
              flex
              h-9
              w-9
              items-center
              justify-center
              rounded-full
              bg-[var(--oc-surface-muted)]
              text-[var(--oc-muted)]
              bg-[var(--oc-surface)]/[0.04]
              text-[var(--oc-muted)]
            "
          >
            <Link2 className="h-4 w-4" />
          </div>

          <p
            className="
              mt-2
              text-[11.5px]
              font-semibold
              text-[var(--oc-text-secondary)]
              text-[var(--oc-muted)]
            "
          >
            Aucune activité disponible
          </p>

          <p
            className="
              mx-auto
              mt-1
              max-w-[300px]
              text-[10px]
              leading-4
              text-[var(--oc-muted)]
              text-[var(--oc-muted)]
            "
          >
            Les activités déjà associées
            à une séance ne sont pas proposées.
          </p>
        </div>
      ) : (
        <div
          className="
            mt-3
            space-y-2
          "
        >
          {activities.map(
            activity => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                submitting={
                  submittingActivityId
                  === activity.id
                }
                onAdd={onAdd}
              />
            ),
          )}
        </div>
      )}
    </div>
  )
}
