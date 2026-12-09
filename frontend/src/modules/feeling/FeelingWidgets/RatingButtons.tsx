import {
  Heart,
  Star,
} from 'lucide-react'

import { RATING_ICON_CLASSES } from './ratingStyles'

const LABELS = {
  energy: ['Épuisé', 'Fatigué', 'Correct', 'Bien', 'Très frais'],
  pain: ['Très gêné', 'Gêné', 'Moyen', 'Bien', 'Aucune gêne'],
} as const

const ACTIVE_BUTTON = {
  energy: 'border-rose-200 bg-rose-50 dark:border-rose-400/25 dark:bg-rose-400/10',
  pain: 'border-[var(--oc-accent)]/30 bg-[var(--oc-accent-soft)]',
} as const

/**
 * Note de 1 à 5 : la réponse en grand, cinq gros boutons (cœurs pour
 * l'énergie, étoiles pour le bien-être) et l'échelle rappelée dessous.
 */
export function RatingButtons({
  value,
  disabled,
  variant,
  onChange,
}: {
  value: number
  disabled: boolean
  variant: 'energy' | 'pain'
  onChange: (
    value: number,
  ) => void
}) {
  const Icon = variant === 'energy' ? Heart : Star
  const labels = LABELS[variant]
  const currentLabel = labels[Math.max(0, Math.min(4, value - 1))]

  return (
    <div>
      <p className="text-[22px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)]" aria-live="polite">
        {currentLabel}
        <span className="sr-only"> ({value} sur 5)</span>
      </p>

      <div className="mt-3 grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map(rating => {
          const active = rating <= value
          return (
            <button
              key={rating}
              type="button"
              disabled={disabled}
              aria-label={`${rating} sur 5`}
              aria-pressed={rating === value}
              onClick={() => {
                onChange(rating)
              }}
              className={[
                'flex h-12 items-center justify-center rounded-[14px] border transition disabled:opacity-40',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--oc-accent)]',
                active
                  ? ACTIVE_BUTTON[variant]
                  : 'border-[var(--oc-border)] bg-[var(--oc-surface-muted)] hover:border-[var(--oc-border-strong)]',
              ].join(' ')}
            >
              <Icon
                className={`h-6 w-6 transition-all ${active ? RATING_ICON_CLASSES[variant] : 'fill-transparent text-[var(--oc-muted-soft)]'}`}
                strokeWidth={2}
              />
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex justify-between gap-3 text-[13px] text-[var(--oc-muted)]">
        <span>{labels[0]}</span>
        <span>{labels[4]}</span>
      </div>
    </div>
  )
}
