import {
  ArrowDownUp,
  FilterX,
  Search,
} from 'lucide-react'

import {
  formatSortLabel,
  formatSportType,
} from './utils'

import type {
  PeriodFilter,
  SortOption,
} from './utils'

import type {
  ActivityPageState,
} from './useActivityPage'


/** Barre de filtres : recherche, période, sport, tri et réinitialisation. */
export function ActivityFilterBar({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    activities,
    search,
    setSearch,
    period,
    setPeriod,
    sport,
    setSport,
    sort,
    setSort,
    sportOptions,
    filteredActivities,
    filtersAreActive,
    resetFilters,
  } = page

  return (
    <section
      className="
        mt-3
        rounded-[13px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-3
        dark:border-[var(--oc-border)]
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          flex
          flex-col
          gap-2.5
          xl:flex-row
          xl:items-center
        "
      >
        <label
          className="
            flex
            h-10
            min-w-0
            flex-1
            items-center
            gap-2.5
            rounded-[9px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface-muted)]
            px-3
            transition
            focus-within:border-emerald-500/35
            focus-within:bg-[var(--oc-surface-hover)]
            dark:border-[var(--oc-border)]
            dark:bg-[var(--oc-surface)]/[0.025]
            dark:focus-within:bg-[var(--oc-surface-hover)]/[0.035]
          "
        >
          <Search
            className="
              h-4
              w-4
              shrink-0
              text-[var(--oc-muted-soft)]
            "
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value,
              )
            }
            placeholder="Rechercher une activité…"
            className="
              min-w-0
              flex-1
              bg-transparent
              text-[12px]
              text-[var(--oc-text-secondary)]
              outline-none
              placeholder:text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-muted-soft)]
            "
          />
        </label>


        <div
          className="
            grid
            grid-cols-2
            gap-2
            sm:grid-cols-3
            xl:flex
          "
        >
          <select
            value={period}
            onChange={(event) => {
              setPeriod(
                event.target
                  .value as PeriodFilter,
              )
            }}
            className="
              h-10
              rounded-[9px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface-muted)]
              px-3
              text-[11px]
              font-medium
              text-[var(--oc-text-secondary)]
              outline-none
              transition
              focus:border-emerald-500/35
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]/[0.025]
              dark:text-[var(--oc-muted-soft)]
            "
            aria-label="Période"
          >
            <option value="30d">
              30 jours
            </option>

            <option value="3m">
              3 mois
            </option>

            <option value="6m">
              6 mois
            </option>

            <option value="1y">
              1 an
            </option>

            <option value="all">
              Toutes les dates
            </option>
          </select>


          <select
            value={sport}
            onChange={(event) =>
              setSport(
                event.target.value,
              )
            }
            className="
              h-10
              min-w-0
              rounded-[9px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface-muted)]
              px-3
              text-[11px]
              font-medium
              text-[var(--oc-text-secondary)]
              outline-none
              transition
              focus:border-emerald-500/35
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]/[0.025]
              dark:text-[var(--oc-muted-soft)]
            "
            aria-label="Sport"
          >
            <option value="all">
              Tous les sports
            </option>

            {sportOptions.map(
              sportType => (
                <option
                  key={sportType}
                  value={sportType}
                >
                  {
                    formatSportType(
                      sportType,
                    )
                  }
                </option>
              ),
            )}
          </select>


          <select
            value={sort}
            onChange={(event) => {
              setSort(
                event.target
                  .value as SortOption,
              )
            }}
            className="
              col-span-2
              h-10
              rounded-[9px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface-muted)]
              px-3
              text-[11px]
              font-medium
              text-[var(--oc-text-secondary)]
              outline-none
              transition
              focus:border-emerald-500/35
              sm:col-span-1
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]/[0.025]
              dark:text-[var(--oc-muted-soft)]
            "
            aria-label="Tri"
          >
            <option value="recent">
              Plus récentes
            </option>

            <option value="oldest">
              Plus anciennes
            </option>

            <option value="distance">
              Plus longues
            </option>

            <option value="duration">
              Durée
            </option>

            <option value="elevation">
              Dénivelé
            </option>
          </select>
        </div>


        {filtersAreActive && (
          <button
            type="button"
            onClick={
              resetFilters
            }
            className="
              flex
              h-10
              shrink-0
              items-center
              justify-center
              gap-1.5
              rounded-[9px]
              border
              border-[var(--oc-border)]
              px-3
              text-[10px]
              font-semibold
              text-[var(--oc-muted-soft)]
              transition
              hover:bg-[var(--oc-surface-muted)]
              hover:text-[var(--oc-text-secondary)]
              dark:border-[var(--oc-border)]
              dark:hover:bg-[var(--oc-surface)]/[0.035]
              dark:hover:text-[var(--oc-muted-soft)]
            "
          >
            <FilterX
              className="
                h-3.5
                w-3.5
              "
            />

            Réinitialiser
          </button>
        )}
      </div>


      <div
        className="
          mt-3
          flex
          flex-wrap
          items-center
          justify-between
          gap-2
          border-t
          border-[var(--oc-border)]
          pt-2.5
          text-[10px]
          text-[var(--oc-muted-soft)]
          dark:border-[var(--oc-border)]
          dark:text-[var(--oc-muted)]
        "
      >
        <span>
          {
            filteredActivities.length
          }
          {' activité'}
          {
            filteredActivities.length
            > 1
              ? 's'
              : ''
          }
          {' affichée'}
          {
            filteredActivities.length
            > 1
              ? 's'
              : ''
          }
          {' sur '}
          {activities.length}
        </span>

        <span
          className="
            flex
            items-center
            gap-1.5
          "
        >
          <ArrowDownUp
            className="
              h-3
              w-3
            "
          />

          {
            formatSortLabel(
              sort,
            )
          }
        </span>
      </div>
    </section>
  )
}
