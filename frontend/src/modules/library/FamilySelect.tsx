/**
 * Choix de la famille de séances : un bouton qui ouvre la liste dans
 * un panneau latéral
 * (sigle court, nom complet, nombre de séances).
 */

import { Check, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'

export interface FamilyOption {
  key: string
  short: string
  title: string
  count: number
}

export function FamilySelect({
  options,
  value,
  onChange,
}: {
  options: FamilyOption[]
  value: string
  onChange: (key: string) => void
}) {
  const [open, setOpen] = useState(false)
  const current = options.find(option => option.key === value) ?? options[0]

  return (
    <div className="w-full sm:w-[340px]">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Famille de séances : ${current.title}`}
        onClick={() => setOpen(true)}
        className="flex h-12 w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-left transition hover:border-[var(--oc-border-strong)]"
      >
        <span className="flex h-8 min-w-11 items-center justify-center rounded-[9px] bg-[var(--oc-accent-soft)] px-2 text-[13px] font-bold text-[var(--oc-accent)]">
          {current.short}
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--oc-text)]">{current.title}</span>
        <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{current.count}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
      </button>

      {open && (
        <PagePanel eyebrow="Bibliothèque" title="Familles de séances" onClose={() => setOpen(false)}>
          <ul className="space-y-1">
            {options.map(option => {
              const selected = option.key === value
              return (
                <li key={option.key}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      onChange(option.key)
                      setOpen(false)
                    }}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-[12px] px-2.5 py-2 text-left hover:bg-[var(--oc-surface-hover)] ${selected ? 'bg-[var(--oc-accent-soft)]' : ''}`}
                  >
                    <span className={`flex h-8 min-w-11 items-center justify-center rounded-[9px] px-2 text-[13px] font-bold ${selected ? 'bg-[var(--oc-accent)] text-white' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]'}`}>
                      {option.short}
                    </span>
                    <span className="min-w-0 flex-1 text-[15px] font-medium text-[var(--oc-text)]">{option.title}</span>
                    <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{option.count}</span>
                    <Check className={`h-4 w-4 shrink-0 text-[var(--oc-accent)] ${selected ? '' : 'invisible'}`} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </PagePanel>
      )}
    </div>
  )
}
