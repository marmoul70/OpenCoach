/**
 * Message d'erreur, le même partout : icône, texte rouge lisible (≥ 4,5:1 en clair et en sombre),
 * annoncé aux lecteurs d'écran. `onRetry` ajoute « Réessayer » quand relancer peut suffire
 * (chargement raté) ; `boxed` le pose sur un fond rouge pâle quand il doit se voir de loin.
 */

import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

export function ErrorText({ children, onRetry, boxed = false, className = '' }: {
  children: ReactNode
  onRetry?: () => void
  boxed?: boolean
  className?: string
}) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 text-[14px] font-medium leading-snug text-[var(--oc-danger)] ${boxed ? 'rounded-[12px] bg-[var(--oc-danger-soft)] px-3 py-2.5' : ''} ${className}`}
    >
      <CircleAlert className="mt-[2px] h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        {children}
        {onRetry && (
          <>
            {' '}
            <button type="button" onClick={onRetry} className="oc-tap font-semibold text-[var(--oc-accent)] underline-offset-2 hover:underline">
              Réessayer
            </button>
          </>
        )}
      </p>
    </div>
  )
}
