import {
  Eye,
} from 'lucide-react'

import type {
  Race,
} from '../types'

import {
  NumberCell,
  RaceTypePill,
  RaceResult,
} from './parts'

import {
  formatDateShort,
  formatNumber,
} from './utils'


export function RaceTableRow({
  race,
  history,
  onOpen,
}: {
  race: Race
  history: boolean
  onOpen: () => void
}) {
  return (
    <tr
      className="
        border-b
        border-[var(--oc-border)]
        transition
        last:border-b-0
        hover:bg-[var(--oc-surface-hover)]
        dark:border-[var(--oc-border)]
        dark:hover:bg-[var(--oc-surface-hover)]
      "
    >
      <td
        className="
          whitespace-nowrap
          px-4
          py-3
          text-[10.5px]
          font-semibold
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {
          formatDateShort(
            race.date,
          )
        }
      </td>

      <td
        className="
          max-w-[300px]
          px-4
          py-3
        "
      >
        <p
          className="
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
            truncate
            text-[9px]
            text-[var(--oc-muted-soft)]
          "
        >
          {race.location}
        </p>
      </td>

      <td
        className="
          px-4
          py-3
        "
      >
        <RaceTypePill
          type={
            race.type
          }
        />
      </td>

      <NumberCell>
        {
          formatNumber(
            race.distanceKm,
          )
        } km
      </NumberCell>

      <NumberCell>
        {
          race.elevationGainM
            ? (
                `${Math.round(
                  race.elevationGainM,
                )} m`
              )
            : '—'
        }
      </NumberCell>

      {history && (
        <NumberCell>
          <RaceResult
            race={
              race
            }
          />
        </NumberCell>
      )}

      <td
        className="
          px-4
          py-3
          text-right
        "
      >
        <button
          type="button"
          aria-label="Voir la course"
          title="Voir la course"
          onClick={
            onOpen
          }
          className="
            inline-flex
            h-8
            w-8
            items-center
            justify-center
            rounded-[8px]
            border
            border-emerald-500/20
            bg-emerald-500/[0.06]
            text-emerald-600
            transition
            hover:bg-emerald-500/[0.11]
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
      </td>
    </tr>
  )
}
