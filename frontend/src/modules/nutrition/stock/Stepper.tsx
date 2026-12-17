import { Minus, Plus } from 'lucide-react'

import { formatNumber } from './product'

const BUTTON = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)] hover:border-[var(--oc-accent)] disabled:opacity-35'

/** Compteur à gros boutons, utilisable d'une main. */
export function Stepper({ label, value, step = 1, min = 0, max = 100, onChange }: {
  label: string
  value: number
  step?: number
  min?: number
  max?: number
  onChange: (value: number) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label={`Moins : ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={BUTTON}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <output aria-label={label} className="w-10 text-center text-[17px] font-bold tabular-nums text-[var(--oc-text)]">{formatNumber(value)}</output>
      <button type="button" aria-label={`Plus : ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={BUTTON}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
