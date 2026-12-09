/**
 * En-tête du fil des activités : période (boutons), totaux en grand,
 * recherche, sport et tri.
 */

import {
  Search,
  X,
} from 'lucide-react'

import type {
  ActivityPageState,
} from './useActivityPage'

import {
  formatSortLabel,
  formatSportType,
  formatSummaryDistance,
  formatSummaryDuration,
  type PeriodFilter,
  type SortOption,
} from './utils'


const PERIODS: Array<[PeriodFilter, string]> = [
  ['7d', '7 j'],
  ['30d', '30 j'],
  ['3m', '3 mois'],
  ['6m', '6 mois'],
  ['1y', '1 an'],
  ['all', 'Tout'],
]


const SORTS: SortOption[] = [
  'recent',
  'oldest',
  'distance',
  'duration',
  'elevation',
]


const CONTROL = `
  h-11 rounded-[8px] border border-[var(--oc-border)] bg-[var(--oc-surface)]
  px-3 text-[14px] text-[var(--oc-text)] outline-none transition
  focus:border-[var(--oc-accent)]
`


export function PeriodPicker({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    period,
    setPeriod,
  } = page

  return (
    <div
      role="group"
      aria-label="Période"
      // Six périodes à largeur égale : tiennent dans la colonne de 340 px sans défilement.
      className="grid grid-cols-6 gap-0.5 rounded-full bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)]"
    >
      {PERIODS.map(([value, label]) => {
        const active = period === value

        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => setPeriod(value)}
            className={[
              'min-w-0 whitespace-nowrap rounded-full px-1 py-1.5 text-[13px] font-semibold transition',
              active
                ? 'bg-[var(--oc-surface)] text-[var(--oc-text)] shadow-sm ring-1 ring-[var(--oc-border)]'
                : 'text-[var(--oc-muted)] hover:text-[var(--oc-text)]',
            ].join(' ')}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}


export function PeriodTotals({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    summary,
  } = page

  const items: Array<[string, string]> = [
    ['Sorties', String(summary.count)],
    ['Distance', formatSummaryDistance(summary.distanceM)],
    ['Temps', formatSummaryDuration(summary.durationSeconds)],
    ['Dénivelé', `${Math.round(summary.elevationM).toLocaleString('fr-FR')} m`],
  ]

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-border)]">
      {items.map(([label, value]) => (
        <div key={label} className="bg-[var(--oc-surface)] px-4 py-3.5">
          <dt className="text-[13px] font-medium text-[var(--oc-muted)]">
            {label}
          </dt>
          <dd className="mt-0.5 text-[24px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}


export function ActivityFilters({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    search,
    setSearch,
    sport,
    setSport,
    sort,
    setSort,
    sportOptions,
    filtersAreActive,
    resetFilters,
  } = page

  return (
    <div className="space-y-2">
      <label className="relative block">
        <span className="sr-only">Rechercher</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher une activité…"
          className={`${CONTROL} w-full pl-9`}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={sport}
          onChange={(event) => setSport(event.target.value)}
          aria-label="Sport"
          className={CONTROL}
        >
          <option value="all">Tous les sports</option>
          {sportOptions.map((option) => (
            <option key={option} value={option}>
              {formatSportType(option)}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as SortOption)}
          aria-label="Tri"
          className={CONTROL}
        >
          {SORTS.map((option) => (
            <option key={option} value={option}>
              {formatSortLabel(option)}
            </option>
          ))}
        </select>
      </div>

      {filtersAreActive && (
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 px-1 text-[13px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Réinitialiser les filtres
        </button>
      )}
    </div>
  )
}
