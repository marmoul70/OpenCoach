import {
  CalendarDays,
  MapPin,
} from 'lucide-react'

import type {
  Race,
} from '../types'

import {
  formatDate,
  formatDuration,
  formatNumber,
  formatRaceType,
} from './utils'

import {
  HeroMetric,
  RacePriorityBadge,
  RaceStatusBadge,
} from './parts'

import {
  CardWatermark,
} from '../../../components/ui/CardWatermark'

import {
  useRaceProfile,
} from '../useRaceProfile'


export function RaceHeader({
  race,
}: {
  race: Race
}) {
  const profile = useRaceProfile(race.id)

  return (
    <section
      className="
        oc-watermarked
        rounded-[14px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-5
        sm:p-6
      "
    >
      <CardWatermark variant="strata" profile={profile} />

      <div className="relative">
        <div
          className="
            flex
            flex-wrap
            items-center
            justify-between
            gap-3
          "
        >
          <div
            className="
              flex
              flex-wrap
              items-center
              gap-2
            "
          >
            <RacePriorityBadge
              priority={race.priority}
            />

            <RaceStatusBadge
              status={race.status}
            />
          </div>

          <span
            className="
              text-[13px]
              font-bold
                                          text-[var(--oc-muted)]
            "
          >
            {formatRaceType(race.type)}
          </span>
        </div>


        <h2
          className="
            mt-5
            text-[22px]
            font-bold
            leading-tight
            tracking-[-0.03em]
            text-[var(--oc-text)]
            sm:text-[24px]
          "
        >
          {race.name}
        </h2>

        <div
          className="
            mt-2.5
            flex
            flex-wrap
            items-center
            gap-x-4
            gap-y-2
            text-[13px]
            font-medium
            text-[var(--oc-muted)]
          "
        >
          <span
            className="
              flex
              items-center
              gap-1.5
            "
          >
            <CalendarDays
              className="
                h-3.5
                w-3.5
                text-[var(--oc-accent)]
              "
            />

            {formatDate(race.date)}
          </span>

          <span
            className="
              flex
              items-center
              gap-1.5
            "
          >
            <MapPin
              className="
                h-3.5
                w-3.5
                text-[var(--oc-accent)]
              "
            />

            {race.location}
          </span>
        </div>


        <div
          className="
            mt-5
            grid
            grid-cols-2
            gap-x-5
            gap-y-4
            border-t
            border-[var(--oc-border)]
            pt-4
            sm:grid-cols-4
          "
        >
          <HeroMetric
            label="Distance"
            value={`${formatNumber(race.distanceKm)} km`}
          />

          <HeroMetric
            label="Dénivelé"
            value={
              race.elevationGainM !== undefined
                ? `${Math.round(race.elevationGainM)} m`
                : '—'
            }
          />

          <HeroMetric
            label="Objectif"
            value={
              race.targetTimeMinutes !== undefined
                ? formatDuration(race.targetTimeMinutes)
                : '—'
            }
          />

          <HeroMetric
            label="Rôle"
            value={
              race.priority === 'primary'
                ? 'Objectif A'
                : 'Préparation'
            }
          />
        </div>
      </div>
    </section>
  )
}
