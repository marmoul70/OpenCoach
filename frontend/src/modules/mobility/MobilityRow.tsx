/** Ligne « Souplesse » d'un jour : proposition facultative, ou séance faite. */

import { Check, ChevronRight, PersonStanding } from 'lucide-react'
import { useState } from 'react'

import { MobilityPanel } from './MobilityPanel'
import type { MobilityWeek } from './mobilityApi'

const FRAME = 'border border-dashed border-[var(--oc-border-strong)] rounded-[14px] hover:bg-[var(--oc-surface)]'
const LAYOUTS = {
  card: `min-h-14 items-center gap-3 px-4 py-3 ${FRAME}`,
  line: 'min-h-12 items-center gap-2.5 rounded-[8px] py-1 hover:bg-[var(--oc-surface-hover)]',
  column: `min-h-12 items-start gap-1.5 p-2.5 ${FRAME}`,
}

export function MobilityRow({ week, date, className = '', variant = 'card' }: {
  week: MobilityWeek | null
  date: string
  className?: string
  /** `line` : dans la carte d'un jour ; `column` : colonne étroite du PC. */
  variant?: keyof typeof LAYOUTS
}) {
  const [open, setOpen] = useState(false)
  const done = week?.done.find(item => item.date === date)
  const suggestion = week?.suggestions.find(item => item.date === date)
  const key = done?.routine ?? suggestion?.routine
  const routine = week?.routines.find(item => item.key === key)
  if (!week || !routine) return null

  return (
    <div className={className}>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`flex w-full text-left transition ${LAYOUTS[variant]}`}
      >
        {variant === 'card'
          ? <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-surface-muted)]"><PersonStanding className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" /></span>
          : <PersonStanding className="h-[18px] w-[18px] shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />}
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold leading-snug text-[var(--oc-text)] ${variant === 'column' ? 'text-[13px]' : variant === 'line' ? 'text-[14px]' : 'text-[15px]'}`}>{routine.name}</span>
          <span className="block text-[13px] text-[var(--oc-muted)]">
            {done ? 'Faite' : variant === 'column' ? `${routine.minutes} min` : `${routine.minutes} min · si tu en as envie`}
          </span>
        </span>
        {variant !== 'column' && (done
          ? <Check className="h-4 w-4 shrink-0 text-[var(--oc-success)]" aria-hidden="true" />
          : <ChevronRight className={`shrink-0 text-[var(--oc-muted-soft)] ${variant === 'card' ? 'h-5 w-5' : 'h-4 w-4'}`} aria-hidden="true" />)}
      </button>
      {open && (
        <MobilityPanel
          routines={week.routines}
          initial={routine.key}
          reason={done ? undefined : suggestion?.reason}
          changeSeconds={week.change_seconds}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}
