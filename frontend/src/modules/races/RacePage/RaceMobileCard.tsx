import {
  Eye,
  MapPin,
} from 'lucide-react'

import type {
  Race,
} from '../types'

import {
  MobileMetric,
  PriorityPill,
  RaceTypePill,
} from './parts'

import {
  formatDateShort,
  formatNumber,
  formatDuration,
  formatStatus,
  resultText,
} from './utils'


export function RaceMobileCard({
  race,
  history,
  onOpen,
}: {
  race: Race
  history: boolean
  onOpen: () => void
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
            <span
              className="
                text-[9px]
                font-bold
                uppercase
                tracking-[0.07em]
                text-[var(--oc-muted-soft)]
              "
            >
              {
                formatDateShort(
                  race.date,
                )
              }
            </span>

            <RaceTypePill
              type={
                race.type
              }
            />

            <PriorityPill
              priority={
                race.priority
              }
            />
          </div>

          <h3
            className="
              mt-2
              text-[15px]
              font-semibold
              tracking-[-0.02em]
              text-[var(--oc-text-secondary)]
              dark:text-[var(--oc-text-secondary)]
            "
          >
            {race.name}
          </h3>

          <p
            className="
              mt-1
              flex
              items-center
              gap-1
              text-[10px]
              text-[var(--oc-muted-soft)]
            "
          >
            <MapPin
              className="
                h-3
                w-3
              "
            />

            {race.location}
          </p>
        </div>


        <button
          type="button"
          aria-label="Voir la course"
          onClick={
            onOpen
          }
          className="
            flex
            h-8
            w-8
            shrink-0
            items-center
            justify-center
            rounded-[8px]
            border
            border-emerald-500/20
            bg-emerald-500/[0.06]
            text-emerald-600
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
      </div>


      <div
        className="
          mt-3
          grid
          grid-cols-2
          gap-x-6
          gap-y-3
          rounded-[10px]
          bg-[var(--oc-surface-muted)]
          px-3
          py-3
          dark:bg-[var(--oc-surface-muted)]
        "
      >
        <MobileMetric
          label="Distance"
          value={
            `${formatNumber(
              race.distanceKm,
            )} km`
          }
        />

        <MobileMetric
          label="Dénivelé"
          value={
            race.elevationGainM
              ? (
                  `${Math.round(
                    race.elevationGainM,
                  )} m`
                )
              : '—'
          }
        />

        {history ? (
          <MobileMetric
            label="Résultat"
            value={
              resultText(
                race,
              )
            }
          />
        ) : (
          <MobileMetric
            label="Objectif"
            value={
              race.targetTimeMinutes
                ? formatDuration(
                    race.targetTimeMinutes,
                  )
                : '—'
            }
          />
        )}

        <MobileMetric
          label="Statut"
          value={
            formatStatus(
              race.status,
            )
          }
        />
      </div>
    </article>
  )
}
