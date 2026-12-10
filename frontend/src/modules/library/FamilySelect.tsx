/**
 * Choix de la famille de séances : un bouton qui ouvre une liste
 * (sigle court, nom complet, nombre de séances).
 */

import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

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
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const current = options.find(option => option.key === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  function choose(key: string) {
    onChange(key)
    setOpen(false)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      setOpen(false)
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActive(Math.max(0, options.findIndex(option => option.key === value)))
        return
      }
      setActive(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
    }
    if ((event.key === 'Enter' || event.key === ' ') && open) {
      event.preventDefault()
      choose(options[active].key)
    }
  }

  return (
    <div ref={rootRef} className="relative w-full sm:w-[340px]" onKeyDown={onKeyDown}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Famille de séances : ${current.title}`}
        onClick={() => {
          setActive(Math.max(0, options.findIndex(option => option.key === value)))
          setOpen(state => !state)
        }}
        className={`flex h-12 w-full items-center gap-3 rounded-[14px] border bg-[var(--oc-surface)] px-3 text-left transition ${open ? 'border-[var(--oc-accent)] ring-4 ring-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}
      >
        <span className="flex h-8 min-w-11 items-center justify-center rounded-[9px] bg-[var(--oc-accent-soft)] px-2 text-[13px] font-bold text-[var(--oc-accent)]">
          {current.short}
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--oc-text)]">{current.title}</span>
        <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{current.count}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--oc-muted)] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Familles de séances"
          className="absolute left-0 right-0 z-30 mt-2 max-h-[min(420px,60vh)] overflow-y-auto rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.14)]"
        >
          {options.map((option, index) => {
            const selected = option.key === value
            return (
              <li
                key={option.key}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option.key)}
                className={`flex cursor-pointer items-center gap-3 rounded-[10px] px-2.5 py-2 ${index === active ? 'bg-[var(--oc-surface-hover)]' : ''}`}
              >
                <span className={`flex h-8 min-w-11 items-center justify-center rounded-[9px] px-2 text-[13px] font-bold ${selected ? 'bg-[var(--oc-accent)] text-white' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]'}`}>
                  {option.short}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[var(--oc-text)]">{option.title}</span>
                <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{option.count}</span>
                <Check className={`h-4 w-4 shrink-0 text-[var(--oc-accent)] ${selected ? '' : 'invisible'}`} aria-hidden="true" />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
