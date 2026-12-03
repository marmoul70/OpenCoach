import {
  CalendarDays,
  ChevronRight,
  Flag,
  MapPin,
} from 'lucide-react'

import type {
  Race,
} from '../types'

import {
  HeroMetric,
} from './parts'

import {
  daysUntil,
  formatDateLong,
  formatRaceType,
  formatNumber,
  formatDuration,
} from './utils'


export function PrimaryRaceHero({
  race,
  preparationCount,
  onOpen,
}: {
  race: Race
  preparationCount: number
  onOpen: () => void
}) {
  const days =
    daysUntil(
      race.date,
    )

  return (
    <section
      className="
        relative
        overflow-hidden
        rounded-[16px]
        border
        border-white/[0.07]
        bg-[#141917]
        text-white
        shadow-[0_12px_38px_rgba(4,12,8,0.10)]
      "
    >
      <div
        className="
          pointer-events-none
          absolute
          -right-24
          -top-28
          h-72
          w-72
          rounded-full
          bg-emerald-500/[0.11]
          blur-3xl
        "
      />

      <div
        className="
          relative
          p-5
          sm:p-6
        "
      >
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
              items-center
              gap-2
            "
          >
            <span
              className="
                h-2
                w-2
                rounded-full
                bg-emerald-400
              "
            />

            <span
              className="
                text-[9px]
                font-bold
                uppercase
                tracking-[0.13em]
                text-emerald-400
              "
            >
              Objectif principal
            </span>
          </div>

          <div
            className="
              rounded-full
              border
              border-white/[0.08]
              bg-white/[0.04]
              px-3
              py-1
            "
          >
            <span
              className="
                text-[9px]
                font-semibold
                text-white/45
              "
            >
              {
                days >= 0
                  ? `J-${days}`
                  : 'Terminée'
              }
            </span>
          </div>
        </div>


        <div
          className="
            mt-5
            grid
            gap-5
            lg:grid-cols-[minmax(0,1fr)_auto]
            lg:items-end
          "
        >
          <div>
            <h2
              className="
                max-w-3xl
                text-[27px]
                font-bold
                leading-[1.1]
                tracking-[-0.04em]
                sm:text-[31px]
              "
            >
              {race.name}
            </h2>

            <div
              className="
                mt-3
                flex
                flex-wrap
                items-center
                gap-x-4
                gap-y-2
                text-[11px]
                font-medium
                text-white/50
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

                {
                  formatDateLong(
                    race.date,
                  )
                }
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

              <span>
                {
                  formatRaceType(
                    race.type,
                  )
                }
              </span>
            </div>


            <div
              className="
                mt-5
                flex
                flex-wrap
                gap-x-7
                gap-y-3
              "
            >
              <HeroMetric
                label="Distance"
                value={
                  `${formatNumber(
                    race.distanceKm,
                  )} km`
                }
              />

              <HeroMetric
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

              <HeroMetric
                label="Objectif"
                value={
                  race.targetTimeMinutes
                    ? formatDuration(
                        race.targetTimeMinutes,
                      )
                    : 'À définir'
                }
              />
            </div>


            <div
              className="
                mt-5
                flex
                items-center
                gap-2
                border-t
                border-white/[0.07]
                pt-3
                text-[10px]
                text-white/40
              "
            >
              <Flag
                className="
                  h-3.5
                  w-3.5
                  text-emerald-400
                "
              />

              {preparationCount > 0
                ? (
                    `${preparationCount} course${
                      preparationCount > 1
                        ? 's'
                        : ''
                    } de préparation avant l’objectif`
                  )
                : (
                    'Aucune course de préparation programmée'
                  )}
            </div>
          </div>


          <button
            type="button"
            onClick={
              onOpen
            }
            className="
              inline-flex
              h-9
              shrink-0
              items-center
              justify-center
              gap-1.5
              rounded-[8px]
              border
              border-emerald-400/25
              bg-emerald-400/[0.09]
              px-3
              text-[10px]
              font-semibold
              text-emerald-300
              transition
              hover:bg-emerald-400/[0.14]
            "
          >
            Voir la course

            <ChevronRight
              className="
                h-3.5
                w-3.5
              "
            />
          </button>
        </div>
      </div>
    </section>
  )
}
