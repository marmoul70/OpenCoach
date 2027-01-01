/**
 * Progression : ce que tu sais faire en course et si tu progresses (VMA et allures, temps, endurance, montée,
 * régularité, progression sur plusieurs mois). Sortie de la page Forme, qui garde la récupération au quotidien.
 */

import { ChevronRight } from 'lucide-react'

import { CorosFitnessCard } from '../fitness/CorosFitnessCard'
import { ClimbEfficiencyCard } from '../health/ClimbEfficiency/ClimbEfficiencyCard'
import { EnduranceCard } from '../health/Endurance/EnduranceCard'
import { LongTermTrends } from '../health/LongTermTrends/LongTermTrends'
import { TimesGroup } from '../health/TimesGroup'
import { RegularityCard } from '../widgets/RegularityCard'

export function LevelPage({ onOpenHealth }: { onOpenHealth: () => void }) {
  return (
    <main className="oc-page-shell">
      <div className="space-y-3 lg:space-y-5">
        <header className="pb-1">
          <p className="oc-page-eyebrow">Course à pied</p>
          <h1 className="oc-page-title">
            Progression
          </h1>
          <p className="oc-page-description">
            Ce que tu sais faire en course et ce qui progresse, semaine après semaine.
          </p>
        </header>

        <CorosFitnessCard show="level" />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2 lg:items-start lg:gap-5">
          <TimesGroup />
          <RegularityCard />
        </div>

        <EnduranceCard />

        <ClimbEfficiencyCard />

        <LongTermTrends />

        <button
          type="button"
          onClick={onOpenHealth}
          className="flex w-full items-center justify-between gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition-colors hover:border-[var(--oc-border-strong)] lg:p-5"
        >
          <span className="min-w-0">
            <span className="block text-[17px] font-bold text-[var(--oc-text)]">Ta forme au quotidien</span>
            <span className="mt-0.5 block text-[14px] text-[var(--oc-muted)]">Récupération, sommeil, charge et forme au jour J.</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
        </button>
      </div>
    </main>
  )
}
