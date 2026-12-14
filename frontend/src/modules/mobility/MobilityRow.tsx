/** Ligne « Souplesse » d'un jour : proposition facultative, ou séance faite. */

import { Check, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { MobilityPanel } from './MobilityPanel'
import type { MobilityWeek } from './mobilityApi'

export function MobilityRow({ week, date, className = '' }: {
  week: MobilityWeek | null
  date: string
  className?: string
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
        className="flex min-h-12 w-full items-center gap-3 rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-4 py-2.5 text-left transition hover:bg-[var(--oc-surface)]"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{routine.name}</span>
          <span className="block text-[13px] text-[var(--oc-muted)]">
            {done ? 'Faite' : `${routine.minutes} min · si tu en as envie`}
          </span>
        </span>
        {done
          ? <Check className="h-4 w-4 shrink-0 text-[var(--oc-success)]" aria-hidden="true" />
          : <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />}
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
