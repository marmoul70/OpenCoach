/** Boutons « favori » et « à éviter » d'une séance ou d'un exercice. */

import { Ban, Heart } from 'lucide-react'

import type { SessionPreference } from './libraryApi'

export function PreferenceToggles({
  name,
  value,
  onChange,
}: {
  name: string
  value: SessionPreference | undefined
  onChange: (name: string, next: SessionPreference | null) => void
}) {
  const base = 'inline-flex h-8 w-8 items-center justify-center rounded-full border transition'
  return (
    <span className="inline-flex shrink-0 gap-1">
      <button
        type="button"
        aria-label={`Favori : ${name}`}
        aria-pressed={value === 'favorite'}
        title="Favori : le coach la proposera plus souvent"
        onClick={() => onChange(name, value === 'favorite' ? null : 'favorite')}
        className={`${base} ${value === 'favorite'
          ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-solid)] text-white'
          : 'border-[var(--oc-border)] text-[var(--oc-muted)] hover:text-[var(--oc-accent)]'}`}
      >
        <Heart className="h-3.5 w-3.5" fill={value === 'favorite' ? 'currentColor' : 'none'} />
      </button>
      <button
        type="button"
        aria-label={`À éviter : ${name}`}
        aria-pressed={value === 'avoid'}
        title="À éviter : le coach ne la proposera plus"
        onClick={() => onChange(name, value === 'avoid' ? null : 'avoid')}
        className={`${base} ${value === 'avoid'
          ? 'border-[var(--oc-warning)] bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]'
          : 'border-[var(--oc-border)] text-[var(--oc-muted)] hover:text-[var(--oc-warning)]'}`}
      >
        <Ban className="h-3.5 w-3.5" />
      </button>
    </span>
  )
}
