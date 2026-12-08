/**
 * Rappel de l'arrêt ou de la reprise en cours sur l'écran Coach.
 */

import { useEffect, useState } from 'react'

import { ChevronRight, Stethoscope } from 'lucide-react'

import { fetchReturnPlan, type ReturnPlan } from './returnToTrainingApi'


export function ReturnToTrainingBanner({ onOpen }: { onOpen: () => void }) {
  const [plan, setPlan] = useState<ReturnPlan | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchReturnPlan()
      .then(result => {
        if (!cancelled) setPlan(result)
      })
      .catch(() => {
        // Rappel facultatif : rien à afficher en cas d'erreur.
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!plan || plan.status === 'completed') return null

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-accent)]/40 bg-[var(--oc-accent-soft)] px-4 py-3 text-left transition hover:border-[var(--oc-accent)]"
    >
      <Stethoscope className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-[var(--oc-text)]">{plan.headline}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">
          {plan.status === 'stopped' ? 'Voir l’arrêt' : 'Voir ma reprise'}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" />
    </button>
  )
}
