/**
 * « Demander à CoachIA » : ouvre la discussion avec une question déjà posée,
 * là où on se la pose (débrief, sortie, course, bilan de la semaine).
 * La page ouverte part avec la question : CoachIA sait de quoi on parle.
 * Caché si le serveur n'a pas CoachIA.
 */

import { MessageCircle } from 'lucide-react'

import { openCoachIa } from './openCoachIa'
import { useCoachIaStatus } from './useCoachIaStatus'

export function AskCoachIa({ question, label = 'Demander à CoachIA', className = '' }: {
  question: string
  label?: string
  className?: string
}) {
  const status = useCoachIaStatus()
  if (!status?.installed) return null
  return (
    <button
      type="button"
      onClick={() => openCoachIa(question)}
      className={`inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-border-strong)] print:hidden ${className}`}
    >
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      {label}
    </button>
  )
}
