import type {
  Race,
} from '../types'

import {
  formatDuration,
  formatNumber,
} from './utils'

import {
  ResultItem,
} from './parts'


export function RaceActualResultPanel({
  race,
}: {
  race: Race
}) {
  const result =
    race.actualResult

  const hasResult =
    result.distanceKm !== undefined
    || result.elevationGainM !== undefined
    || result.durationMinutes !== undefined
    || result.trainingLoad !== undefined

  if (
    race.status === 'planned'
    && !hasResult
  ) {
    return null
  }

  const sourceLabel =
    result.source === 'activity'
      ? 'Intervals.icu'
      : result.source === 'manual'
        ? 'Saisie manuelle'
        : race.status === 'not_participated'
          ? 'Non participant'
          : 'Aucune donnée'

  return (
    <section
      className="
        overflow-hidden
        rounded-xl
        border
        border-[var(--oc-border)] dark:border-[var(--oc-border)]
      "
    >
      <div
        className="
          flex items-center
          justify-between
          gap-3
          border-b
          border-[var(--oc-border)] dark:border-[var(--oc-border)]
          px-4 py-3
        "
      >
        <div>
          <h3
            className="
              font-semibold
              text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]
            "
          >
            Résultat utilisé par OpenCoach
          </h3>

          <p
            className="
              mt-0.5
              text-xs
              text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
            "
          >
            Source : {sourceLabel}
          </p>
        </div>

        {result.source === 'activity' && (
          <span
            className="
              rounded-full
              bg-emerald-500/[0.08]
              px-2
              py-0.5
              text-[8px]
              font-semibold
              text-emerald-700
              dark:text-emerald-400
            "
          >
            Données réelles
          </span>
        )}
      </div>

      <div
        className="
          grid
          grid-cols-2
          divide-x
          divide-y
          divide-slate-200 dark:divide-[var(--oc-border)]
          sm:grid-cols-4
          sm:divide-y-0
        "
      >
        <ResultItem
          label="Distance réelle"
          value={
            result.distanceKm !== undefined
              ? (
                  `${formatNumber(
                    result.distanceKm,
                  )} km`
                )
              : '—'
          }
        />

        <ResultItem
          label="D+ réel"
          value={
            result.elevationGainM !== undefined
              ? (
                  `${Math.round(
                    result.elevationGainM,
                  )} m`
                )
              : '—'
          }
        />

        <ResultItem
          label="Durée réelle"
          value={
            result.durationMinutes !== undefined
              ? formatDuration(
                  result.durationMinutes,
                )
              : '—'
          }
        />

        <ResultItem
          label="Charge"
          value={
            result.trainingLoad !== undefined
              ? formatNumber(
                  result.trainingLoad,
                )
              : '—'
          }
        />
      </div>
    </section>
  )
}
