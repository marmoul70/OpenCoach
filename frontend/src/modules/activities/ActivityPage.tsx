/**
 * Onglet Activités (OpenCoach Allure, lot 4) : fil des sorties en cartes,
 * regroupées par semaine, avec le volume de la période en tête.
 * Une sortie ouverte a sa propre page (/activities/<fournisseur>/<id>).
 */

import { Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import {
  ActivityDetailPage,
} from './ActivityDetailPage/ActivityDetailPage'

import {
  ActivityFeed,
} from './ActivityPage/ActivityFeed'

import {
  ROUND_BUTTON,
  SearchBar,
  SearchField,
  SearchScope,
  SortButton,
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
  const searchInput = useRef<HTMLInputElement>(null)

  // « Chercher partout » ne vaut que le temps de la recherche.
  const periodBefore = useRef(page.period)

  function openSearch() {
    periodBefore.current = page.period
    // Safari n'ouvre le clavier que si le champ reçoit le focus pendant le toucher.
    flushSync(() => setSearching(true))
    searchInput.current?.focus()
  }

  function closeSearch() {
    page.setSearch('')
    page.setPeriod(periodBefore.current)
    setSearching(false)
  }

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
        {searching ? (
          <>
            <h1 className="sr-only lg:not-sr-only lg:text-[44px] lg:font-extrabold lg:leading-[1.05] lg:tracking-[-0.04em]">Activités</h1>
            <SearchBar page={page} inputRef={searchInput} onClose={closeSearch} />
          </>
        ) : (
          <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.04em] text-[var(--oc-text)] lg:text-[44px]">
            Activités
          </h1>
        )}
        <div className={searching ? 'hidden lg:block' : 'flex gap-2'}>
          {ready && !searching && (
            <>
              <button type="button" aria-label="Rechercher une sortie" onClick={openSearch} className={ROUND_BUTTON}>
                <Search className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <SortButton page={page} />
            </>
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
          {/* Pendant la recherche sur téléphone, les résultats restent au-dessus du clavier. */}
          <div className={searching ? 'hidden lg:block' : undefined}><PeriodCard page={page} /></div>
          {searching && <SearchScope page={page} />}
          <div className="lg:flex lg:flex-wrap lg:items-center lg:gap-x-3 lg:gap-y-2">
            <SportChips page={page} />
            <div className="hidden min-w-[420px] flex-1 items-center gap-2 lg:flex">
              <SearchField page={page} className="min-w-0 flex-1" />
              <SortSelect page={page} />
            </div>
          </div>
        </div>
      )}

      <ActivityFeed page={page} />
    </main>
  )
}
