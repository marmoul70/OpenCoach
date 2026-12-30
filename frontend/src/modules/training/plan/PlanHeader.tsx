/** En-tête du Plan : semaine affichée, phase de préparation et navigation. */

import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

const NAV_BUTTON = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)]'

export function PlanHeader({ title, subtitle, isCurrentWeek, onPreviousWeek, onNextWeek, onCurrentWeek, note }: {
  title: string
  /** Bulle facultative posée avant les flèches (« Comment j'ai construit ta semaine »). */
  note?: ReactNode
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
      <div className="flex shrink-0 items-center gap-2">
        {note}
        <nav aria-label="Navigation de la semaine" className="flex items-center gap-2">
          <button type="button" onClick={onPreviousWeek} aria-label="Semaine précédente" className={NAV_BUTTON}>
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button type="button" onClick={onNextWeek} aria-label="Semaine suivante" className={NAV_BUTTON}>
            <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </header>
  )
}
