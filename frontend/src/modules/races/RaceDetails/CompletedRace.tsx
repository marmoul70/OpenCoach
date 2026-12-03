import type {
  Race,
} from '../types'

import {
  formatDuration,
  formatNumber,
} from './utils'

import {
  ResultItem,
  RaceStatusBadge,
} from './parts'


export function CompletedRace({
  race,
}: {
  race: Race
}) {
  const result =
    race.actualResult

  const sourceDescription =
    result.source === 'activity'
      ? (
          'Résultat issu de l’activité '
          + 'Intervals.icu associée.'
        )
      : result.source === 'manual'
        ? 'Résultat saisi manuellement.'
        : race.status === 'not_participated'
          ? 'Course non disputée.'
          : 'Aucune donnée réelle disponible.'

  return (
    <section
      className="
        overflow-hidden
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-[var(--oc-border)]
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
          gap-3
          border-b
          border-[var(--oc-border)]
          px-4
          py-3
          dark:border-[var(--oc-border)]
        "
      >
        <div>
          <p
            className="
              text-[9px]
              font-bold
              uppercase
              tracking-[0.08em]
              text-[var(--oc-muted-soft)]
            "
          >
            Résultat
          </p>

          <p
            className="
              mt-1
              text-[11px]
              text-[var(--oc-muted)]
              dark:text-[var(--oc-muted-soft)]
            "
          >
            {sourceDescription}
          </p>
        </div>

        <RaceStatusBadge
          status={race.status}
        />
      </div>


      <div
        className="
          grid
          grid-cols-2
          sm:grid-cols-4
        "
      >
        <ResultItem
          label="Distance"
          value={
            result.distanceKm !== undefined
              ? `${formatNumber(result.distanceKm)} km`
              : '—'
          }
        />

        <ResultItem
          label="Dénivelé"
          value={
            result.elevationGainM !== undefined
              ? `${Math.round(result.elevationGainM)} m`
              : '—'
          }
        />

        <ResultItem
          label="Chrono"
          value={
            result.durationMinutes !== undefined
              ? formatDuration(result.durationMinutes)
              : '—'
          }
        />

        <ResultItem
          label="Charge"
          value={
            result.trainingLoad !== undefined
              ? formatNumber(result.trainingLoad)
              : '—'
          }
        />
      </div>


      {race.ranking !== undefined
        && race.status === 'completed'
        && (
          <div
            className="
              border-t
              border-[var(--oc-border)]
              px-4
              py-3
              dark:border-[var(--oc-border)]
            "
          >
            <p
              className="
                text-[9px]
                font-bold
                uppercase
                tracking-[0.07em]
                text-[var(--oc-muted-soft)]
              "
            >
              Classement
            </p>

            <p
              className="
                mt-1
                text-[15px]
                font-bold
                text-[var(--oc-text-secondary)]
                dark:text-[var(--oc-text-secondary)]
              "
            >
              {race.ranking}e
            </p>
          </div>
        )}


      {race.notes && (
        <div
          className="
            border-t
            border-[var(--oc-border)]
            bg-[var(--oc-surface-hover)]
            px-4
            py-3
            dark:border-[var(--oc-border)]
            dark:bg-[var(--oc-surface-muted)]
          "
        >
          <p
            className="
              text-[9px]
              font-bold
              uppercase
              tracking-[0.07em]
              text-[var(--oc-muted-soft)]
            "
          >
            Notes
          </p>

          <p
            className="
              mt-1.5
              whitespace-pre-wrap
              text-[12px]
              leading-5
              text-[var(--oc-text-secondary)]
              dark:text-[var(--oc-muted-soft)]
            "
          >
            {race.notes}
          </p>
        </div>
      )}
    </section>
  )
}
