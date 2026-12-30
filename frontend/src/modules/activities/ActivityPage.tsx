/**
 * Onglet Activités (OpenCoach Allure, lot 4) : fil des sorties en cartes,
 * regroupées par semaine, avec le volume de la période en tête.
 * Une sortie ouverte a sa propre page (/activities/<fournisseur>/<id>).
 */

import {
  ActivityDetailPage,
} from './ActivityDetailPage/ActivityDetailPage'

import {
  ActivityFeed,
} from './ActivityPage/ActivityFeed'

import {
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
        {/* La recherche d'une sortie passe par la recherche générale (loupe de l'en-tête, Ctrl+K). */}
        <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.04em] text-[var(--oc-text)] lg:text-[44px]">
          Activités
        </h1>
        <div className="flex gap-2">
          {ready && <span className="lg:hidden"><SortButton page={page} /></span>}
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
          <div className="lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-3 lg:gap-y-2">
            <SportChips page={page} />
            <div className="hidden lg:block"><SortSelect page={page} /></div>
          </div>
        </div>
      )}

      <ActivityFeed page={page} />
    </main>
  )
}
