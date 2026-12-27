/** Tuiles des objectifs sans course, partagées par le Plan et le premier réglage. */

import { Check } from 'lucide-react'

import type { GoalOption } from './goalApi'

export function GoalOptions({ options, selected, onSelect }: {
  options: GoalOption[]
  selected: string | null
  onSelect: (key: string) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map(option => {
        const active = selected === option.key
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={active}
            disabled={!option.available}
            onClick={() => onSelect(option.key)}
            className={[
              'flex min-h-[76px] flex-col items-start gap-1 rounded-[14px] border px-3.5 py-3 text-left transition-colors',
              active
                ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]'
                : 'border-[var(--oc-border)] bg-[var(--oc-surface)] enabled:hover:border-[var(--oc-border-strong)]',
              option.available ? '' : 'cursor-not-allowed',
            ].join(' ')}
          >
            <span className="flex w-full items-center gap-2">
              <span className={`min-w-0 flex-1 text-[15px] font-semibold ${option.available ? 'text-[var(--oc-text)]' : 'text-[var(--oc-text-secondary)]'}`}>{option.label}</span>
              {active && <Check className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />}
              {!option.available && (
                <span className="shrink-0 rounded-full bg-[var(--oc-surface-muted)] px-2 py-0.5 text-[13px] font-medium text-[var(--oc-text-secondary)]">Bientôt</span>
              )}
            </span>
            <span className="text-[13px] leading-snug text-[var(--oc-text-secondary)]">{option.summary}</span>
          </button>
        )
      })}
    </div>
  )
}
