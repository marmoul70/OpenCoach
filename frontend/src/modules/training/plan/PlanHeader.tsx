/** En-tête du Plan : semaine affichée, phase de préparation et navigation. */

import { ChevronLeft, ChevronRight } from 'lucide-react'

const NAV_BUTTON = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)]'

export function PlanHeader({ title, subtitle, isCurrentWeek, onPreviousWeek, onNextWeek, onCurrentWeek }: {
  title: string
  subtitle: string
  isCurrentWeek: boolean
  onPreviousWeek: () => void
  onNextWeek: () => void
  onCurrentWeek: () => void
}) {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[36px]">{title}</h1>
        <p className="mt-1 text-[14px] font-medium leading-snug text-[var(--oc-muted)] lg:text-[15px]">{subtitle}</p>
        {!isCurrentWeek && (
          <button type="button" onClick={onCurrentWeek} className="oc-tap mt-1 text-[14px] font-semibold text-[var(--oc-accent)]">
            Revenir à cette semaine
          </button>
        )}
      </div>
      <nav aria-label="Navigation de la semaine" className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={onPreviousWeek} aria-label="Semaine précédente" className={NAV_BUTTON}>
          <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <button type="button" onClick={onNextWeek} aria-label="Semaine suivante" className={NAV_BUTTON}>
          <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </nav>
    </header>
  )
}
