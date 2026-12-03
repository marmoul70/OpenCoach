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


export function RaceHeader({
  race,
}: {
  race: Race
}) {
  return (
    <section
      className="
        relative
        overflow-hidden
        rounded-[15px]
        border
        border-white/[0.07]
        bg-[#141917]
        p-5
        text-white
        shadow-[0_14px_38px_rgba(4,12,8,0.12)]
        sm:p-6
      "
    >
      <div
        className="
          pointer-events-none
          absolute
          -right-20
          -top-24
          h-56
          w-56
          rounded-full
          bg-emerald-500/[0.11]
          blur-3xl
        "
      />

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
              text-[10px]
              font-bold
              uppercase
              tracking-[0.12em]
              text-white/30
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
            text-white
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
            text-[12px]
            font-medium
            text-white/45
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
                text-emerald-400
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
                text-emerald-400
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
            border-white/[0.07]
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
