import type {
  Race,
} from '../types'

import {
  TableHeader,
} from './parts'

import {
  RaceTableRow,
} from './RaceTableRow'

import {
  RaceMobileCard,
} from './RaceMobileCard'


export function RaceResponsiveList({
  races,
  onOpen,
  history = false,
}: {
  races: Race[]
  onOpen: (
    raceId: string,
  ) => void
  history?: boolean
}) {
  return (
    <>
      <div
        className="
          hidden
          md:block
        "
      >
        <table
          className="
            w-full
            border-collapse
          "
        >
          <thead
            className="
              bg-[var(--oc-surface-hover)]
              dark:bg-[var(--oc-surface-muted)]
            "
          >
            <tr
              className="
                border-b
                border-[var(--oc-border)]
                dark:border-[var(--oc-border)]
              "
            >
              <TableHeader>
                Date
              </TableHeader>

              <TableHeader>
                Course
              </TableHeader>

              <TableHeader>
                Type
              </TableHeader>

              <TableHeader
                align="right"
              >
                Distance
              </TableHeader>

              <TableHeader
                align="right"
              >
                D+
              </TableHeader>

              {history && (
                <TableHeader
                  align="right"
                >
                  Résultat
                </TableHeader>
              )}

              <TableHeader
                align="right"
              >
                Action
              </TableHeader>
            </tr>
          </thead>

          <tbody>
            {races.map(
              race => (
                <RaceTableRow
                  key={
                    race.id
                  }
                  race={
                    race
                  }
                  history={
                    history
                  }
                  onOpen={() =>
                    onOpen(
                      race.id,
                    )
                  }
                />
              ),
            )}
          </tbody>
        </table>
      </div>


      <div
        className="
          divide-y
          divide-[var(--oc-border)]
          dark:divide-[var(--oc-border)]
          md:hidden
        "
      >
        {races.map(
          race => (
            <RaceMobileCard
              key={
                race.id
              }
              race={
                race
              }
              history={
                history
              }
              onOpen={() =>
                onOpen(
                  race.id,
                )
              }
            />
          ),
        )}
      </div>
    </>
  )
}
