import {
  ChevronRight,
} from 'lucide-react'

import type {
  Race,
} from '../types'

import {
  PriorityPill,
} from './parts'

import {
  formatDateShort,
  formatNumber,
} from './utils'


export function PreparationRace({
  race,
  primary = false,
  first = false,
  onOpen,
}: {
  race: Race
  primary?: boolean
  first?: boolean
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      onClick={
        onOpen
      }
      className="
        group
        relative
        flex
        w-full
        items-stretch
        gap-3
        text-left
      "
    >
      <div
        className="
          relative
          flex
          w-5
          shrink-0
          justify-center
        "
      >
        {!first && (
          <span
            className="
              absolute
              bottom-1/2
              top-0
              w-px
              bg-[var(--oc-border-strong)]
              dark:bg-[var(--oc-surface-muted)]
            "
          />
        )}

        <span
          className={[
            (
              'relative z-10 mt-4 '
              + 'h-2.5 w-2.5 '
              + 'rounded-full '
              + 'ring-4 '
              + 'ring-[var(--oc-surface)] '
              + 'dark:ring-[var(--oc-surface)]'
            ),
            primary
              ? 'bg-emerald-500'
              : 'bg-[var(--oc-muted-soft)] dark:bg-[var(--oc-muted-soft)]',
          ].join(' ')}
        />

        <span
          className="
            absolute
            bottom-0
            top-1/2
            w-px
            bg-[var(--oc-border-strong)]
            dark:bg-[var(--oc-surface-muted)]
          "
        />
      </div>


      <div
        className="
          flex
          min-w-0
          flex-1
          items-center
          justify-between
          gap-3
          border-b
          border-[var(--oc-border)]
          py-3
          last:border-b-0
          dark:border-[var(--oc-border)]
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

            <PriorityPill
              priority={
                race.priority
              }
            />
          </div>

          <p
            className="
              mt-1
              truncate
              text-[12px]
              font-semibold
              text-[var(--oc-text-secondary)]
              dark:text-[var(--oc-text-secondary)]
            "
          >
            {race.name}
          </p>

          <p
            className="
              mt-0.5
              text-[9.5px]
              text-[var(--oc-muted-soft)]
            "
          >
            {
              formatNumber(
                race.distanceKm,
              )
            } km

            {race.elevationGainM
              ? (
                  ` · ${Math.round(
                    race.elevationGainM,
                  )} m D+`
                )
              : ''}
          </p>
        </div>

        <ChevronRight
          className="
            h-4
            w-4
            shrink-0
            text-[var(--oc-muted-soft)]
            transition
            group-hover:translate-x-0.5
            group-hover:text-emerald-500
          "
        />
      </div>
    </button>
  )
}


/* ============================================================
   RESPONSIVE LIST
   ============================================================ */
