/**
 * « Renfo en option » : le programme garde une séance de renfo par semaine,
 * le coach en propose une seconde, courte. Ignorée, elle ne compte nulle part.
 */

import { Dumbbell } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { notifyTrainingSessionUpdated } from '../../core/events/training'
import { openSessionPage } from '../training/sessionRoute'
import { OPTIONAL_DISMISS_KEY, addOptionalStrength, dayLine, fetchOptionalStrength, weekKey, type OptionalStrength } from './optionalStrength'

function dismissedWeek(): string | null {
  try {
    return window.localStorage.getItem(OPTIONAL_DISMISS_KEY)
  } catch {
    return null
  }
}

export function OptionalStrengthCard({ onAdded }: { onAdded?: () => void }) {
  const { toast } = useToast()
  const [suggestion, setSuggestion] = useState<OptionalStrength | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    fetchOptionalStrength()
      .then(result => { if (alive && result && dismissedWeek() !== weekKey(result.date)) setSuggestion(result) })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])

  if (!suggestion) return null
  const current = suggestion

  function dismiss() {
    try {
      window.localStorage.setItem(OPTIONAL_DISMISS_KEY, weekKey(current.date))
    } catch {
      // Stockage indisponible : la carte reviendra au prochain chargement.
    }
    setSuggestion(null)
  }

  async function add() {
    setBusy(true)
    try {
      const created = await addOptionalStrength()
      notifyTrainingSessionUpdated()
      toast({ type: 'success', title: 'Renfo ajouté', message: 'Il est dans ton Plan, en plus du programme.' })
      setSuggestion(null)
      onAdded?.()
      openSessionPage(created.id)
    } catch (reason) {
      toast({ type: 'error', title: 'Renfo non ajouté', message: reason instanceof Error ? reason.message : 'Réessaie.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Renfo en option" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-[18px] py-3.5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <Dumbbell className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[var(--oc-accent)]">En option · {dayLine(current.date)} · {current.minutes} min</p>
          <h2 className="text-[17px] font-bold leading-snug text-[var(--oc-text)]">{current.title.replace('Renfo en option : ', 'Renfo ')}</h2>
          <p className="mt-1 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
            {current.reason} Pas obligatoire : si tu ne la fais pas, rien n’est compté.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void add()}
          className="min-h-10 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Ajout…' : 'Ajouter au Plan'}
        </button>
        <button type="button" onClick={dismiss} className="oc-tap text-[14px] font-medium text-[var(--oc-text-secondary)]">
          Pas cette semaine
        </button>
      </div>
    </section>
  )
}
