/**
 * Page Budget (`/budget`) : l'année en courbe (dépensé, comparaison, cumul mois
 * par mois), la part de chaque catégorie, les achats de l'année rangés par mois,
 * les inscriptions des courses à venir et le prix du kilomètre des chaussures.
 */

import { Plus } from 'lucide-react'
import { useState } from 'react'

import { localToday, openBudgetPanel, useBudget } from '../../core/budget/budgetStore'
import { purchaseRows, shoesPerKm, upcomingRaces, yearChoices } from './budgetMath'
import { CategoryShare } from './CategoryShare'
import { ExpiringProducts } from './ExpiringProducts'
import { Purchases } from './Purchases'
import { RaceFees, ShoeCost } from './SideCards'
import { YearHero } from './YearHero'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonList } from '../../components/feedback/Skeletons'

export function BudgetPage() {
  const { budget, error } = useBudget()
  const today = localToday()
  const thisYear = Number(today.slice(0, 4))
  const [year, setYear] = useState(thisYear)
  const rows = budget ? purchaseRows(budget) : []
  const years = budget ? yearChoices(budget, thisYear) : []
  const races = budget ? upcomingRaces(budget, today) : []
  const shoes = budget ? shoesPerKm(budget) : []

  return (
    <main className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">Budget</h1>
        <button
          type="button"
          aria-label="Ajouter"
          onClick={() => openBudgetPanel({ mode: 'new' })}
          className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] sm:w-auto sm:px-3.5"
        >
          <Plus className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Ajouter</span>
        </button>
      </div>

      <div className="mt-4 space-y-3.5 lg:mt-5 lg:space-y-[18px]">
        {!budget && !error && (
          <SkeletonBlocks label="Chargement du budget">
            <SkeletonHero block="h-28" />
            <SkeletonCard lines={3} />
            <SkeletonList rows={4} />
          </SkeletonBlocks>
        )}
        {!budget && error && <p role="alert" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-[14px] text-[var(--oc-text-secondary)]">{error}</p>}
        {budget && (
          <>
            <ExpiringProducts />
            <div className="grid gap-3.5 lg:grid-cols-[1.6fr_1fr] lg:gap-[18px]">
              <YearHero budget={budget} rows={rows} year={year} years={years} today={today} onYear={setYear} />
              <CategoryShare budget={budget} year={year} />
            </div>
            <div className="grid items-start gap-3.5 lg:grid-cols-[1.6fr_1fr] lg:gap-[18px]">
              <Purchases budget={budget} rows={rows} year={year} />
              <div className="space-y-3.5 lg:space-y-[18px]">
                <RaceFees races={races} />
                <ShoeCost shoes={shoes} />
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
