/** Champs communs aux panneaux des courses (ajout, modification, résultat). */

import type { ReactNode } from 'react'


export const INPUT = 'h-11 w-full min-w-0 rounded-[12px] border border-transparent bg-[var(--oc-surface-muted)] px-3 text-[16px] font-medium text-[var(--oc-text)] placeholder:font-normal placeholder:text-[var(--oc-muted-soft)] transition focus:border-[var(--oc-accent)] focus:bg-[var(--oc-surface)] focus:outline-none lg:text-[15px]'
export const SAVE = 'inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-50'
export const CANCEL = 'h-11 rounded-full px-4 text-[14px] font-semibold text-[var(--oc-text-secondary)] transition hover:bg-[var(--oc-surface-muted)]'

export function Field({ label, optional = false, className = '', children }: { label: string, optional?: boolean, className?: string, children: ReactNode }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1.5 block text-[13px] font-semibold text-[var(--oc-text-secondary)]">
        {label}{optional && <span className="font-normal text-[var(--oc-muted)]"> · facultatif</span>}
      </span>
      {children}
    </label>
  )
}

export function UnitField({ label, value, unit, placeholder, optional, required, onChange }: {
  label: string
  value: string
  unit: string
  placeholder?: string
  optional?: boolean
  required?: boolean
  onChange: (value: string) => void
}) {
  return (
    <Field label={label} optional={optional}>
      <span className="relative block">
        <input className={`${INPUT} pr-11 tabular-nums`} inputMode="decimal" value={value} placeholder={placeholder} required={required} aria-label={label} onChange={event => onChange(event.target.value)} />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[14px] text-[var(--oc-muted)]">{unit}</span>
      </span>
    </Field>
  )
}

/** Une durée en deux cases : heures et minutes. */
export function DurationField({ label, hours, minutes, optional, onChange }: {
  label: string
  hours: string
  minutes: string
  optional?: boolean
  onChange: (hours: string, minutes: string) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1.5 block text-[13px] font-semibold text-[var(--oc-text-secondary)]">
        {label}{optional && <span className="font-normal text-[var(--oc-muted)]"> · facultatif</span>}
      </span>
      <div className="grid grid-cols-2 gap-3">
        {([['h', 'heures', hours, '6'], ['min', 'minutes', minutes, '30']] as const).map(([unit, name, value, placeholder]) => (
          <span key={unit} className="relative block">
            <input
              className={`${INPUT} pr-12 tabular-nums`}
              inputMode="numeric"
              maxLength={3}
              value={value}
              placeholder={placeholder}
              aria-label={`${label}, ${name}`}
              onChange={event => {
                const next = event.target.value.replace(/\D/g, '')
                onChange(unit === 'h' ? next : hours, unit === 'min' ? next : minutes)
              }}
            />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[14px] text-[var(--oc-muted)]">{unit}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
