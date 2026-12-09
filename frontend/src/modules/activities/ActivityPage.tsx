/**
 * Onglet Activités (OpenCoach Allure, lot 4) : fil des sorties en cartes,
 * regroupées par semaine, avec la période et les totaux en tête.
 * Une sortie ouverte a sa propre page (/activities/<fournisseur>/<id>).
 */

import {
  ActivityDetailPage,
} from './ActivityDetailPage/ActivityDetailPage'

import {
  ActivityFeed,
} from './ActivityPage/ActivityFeed'

import {
  ActivityFilters,
  PeriodPicker,
  PeriodTotals,
} from './ActivityPage/ActivityOverview'

import {
  ActivityPanels,
} from './ActivityPage/ActivityPanels'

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
      <header className="mb-6 flex items-end justify-between gap-3 lg:mb-8">
        <div>
          <p className="text-[15px] font-medium text-[var(--oc-muted)]">
            Tes sorties
          </p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
            Activités
          </h1>
        </div>
        <FitImportButton
          onImported={(result) => {
            page.reloadActivities()
            setSelectedActivity({ provider: result.provider, providerActivityId: result.provider_activity_id })
          }}
        />
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
        {ready && (
          <aside className="mb-6 space-y-3 lg:sticky lg:top-8 lg:order-2 lg:mb-0">
            <PeriodPicker page={page} />
            <PeriodTotals page={page} />
            <ActivityFilters page={page} />
          </aside>
        )}

        <div className="min-w-0 lg:order-1">
          <ActivityFeed page={page} />
        </div>
      </div>

      <ActivityPanels page={page} />
    </main>
  )
}
