/**
 * Onglet Activités (OpenCoach Allure, lot 4) : fil des sorties en cartes,
 * regroupées par semaine, avec le volume de la période en tête.
 * Une sortie ouverte a sa propre page (/activities/<fournisseur>/<id>).
 */

import { Search } from 'lucide-react'
import { useState } from 'react'

import {
  ActivityDetailPage,
} from './ActivityDetailPage/ActivityDetailPage'

import {
  ActivityFeed,
} from './ActivityPage/ActivityFeed'

import {
  SearchField,
  SearchPanel,
  SortSelect,
  SportChips,
} from './ActivityPage/ActivityFilters'

import { PeriodCard } from './ActivityPage/PeriodCard'

import {
  useActivityPage,
} from './ActivityPage/useActivityPage'

import { FitImportButton } from './FitImportButton'


const SHELL = `
  mx-auto w-full max-w-[1180px]
  px-4 pb-28 pt-6
  sm:px-6
  lg:px-10 lg:pb-16 lg:pt-10
`


export function ActivityPage() {
  const page =
    useActivityPage()

  const [searching, setSearching] = useState(false)

  const {
    loading,
    error,
    selectedActivity,
    setSelectedActivity,
  } = page

  if (selectedActivity) {
    return (
      <main className={SHELL}>
        <ActivityDetailPage
          activity={selectedActivity}
          onBack={() => setSelectedActivity(null)}
          onNavigate={setSelectedActivity}
        />
      </main>
    )
  }

  const ready = !loading && !error

  return (
    <main className={SHELL}>
      <header className="mb-3.5 -mt-2 flex items-center justify-between gap-3 lg:mb-5 lg:mt-0">
        <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.04em] text-[var(--oc-text)] lg:text-[44px]">
          Activités
        </h1>
        <div className="flex gap-2">
          {ready && (
            <button
              type="button"
              aria-label="Rechercher et trier"
              onClick={() => setSearching(true)}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-accent)] lg:hidden"
            >
              <Search className="h-[18px] w-[18px]" aria-hidden="true" />
              {(page.search.trim() || page.sort !== 'recent') && (
                <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-[var(--oc-surface)] bg-[var(--oc-accent)]" />
              )}
            </button>
          )}
          <FitImportButton
            compact
            onImported={(result) => {
              page.reloadActivities()
              setSelectedActivity({ provider: result.provider, providerActivityId: result.provider_activity_id })
            }}
          />
        </div>
      </header>

      {ready && (
        <div className="mb-4 space-y-2 lg:mb-7 lg:space-y-3">
          <PeriodCard page={page} />
          <div className="lg:flex lg:flex-wrap lg:items-center lg:gap-x-3 lg:gap-y-2">
            <SportChips page={page} />
            <div className="hidden min-w-[420px] flex-1 items-center gap-2 lg:flex">
              <SearchField page={page} className="min-w-0 flex-1" />
              <SortSelect page={page} />
            </div>
          </div>
          <SearchPanel page={page} open={searching} onClose={() => setSearching(false)} />
        </div>
      )}

      <ActivityFeed page={page} />
    </main>
  )
}
