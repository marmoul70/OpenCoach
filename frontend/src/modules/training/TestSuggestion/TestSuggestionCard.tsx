/**
 * « Le bon moment pour un test » : le coach propose un test de VMA ou de seuil
 * pendant une semaine allégée. Rien n'est posé tant que l'athlète ne l'accepte pas.
 */

import { FlaskConical } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useToast } from '../../../components/ui/ToastProvider'
import { notifyTrainingSessionUpdated } from '../../../core/events/training'
import { fetchTestSuggestion, scheduleFieldTest, type TestSuggestion } from '../../../core/training/fieldTestApi'
import { changeSession } from '../../../core/training/sessionChange'
import { openPath } from '../../widgets/openPath'
import { openSessionPage } from '../sessionRoute'
import { DISMISS_KEY, isDismissed, isWaiting, placementLine, suggestionKey } from './testSuggestion'

function storedDismissal(): string | null {
  try {
    return window.localStorage.getItem(DISMISS_KEY)
  } catch {
    return null
  }
}

export function TestSuggestionCard() {
  const { toast } = useToast()
  const [suggestion, setSuggestion] = useState<TestSuggestion | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    fetchTestSuggestion()
      .then(result => { if (alive && result && !isDismissed(result, storedDismissal())) setSuggestion(result) })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])

  if (!suggestion) return null
  const current = suggestion
  const waiting = isWaiting(current)

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, suggestionKey(current))
    } catch {
      // Stockage indisponible : la carte reviendra au prochain chargement.
    }
    setSuggestion(null)
  }

  async function schedule() {
    setBusy(true)
    try {
      if (!current.date) return
      const sessionId = await scheduleFieldTest(current.test, current.date)
      if (current.replaces_session_id) {
        // Le footing remplacé est annulé comme avec « Déplacer, inverser ou annuler ».
        await changeSession(current.replaces_session_id, { action: 'cancel' }, 'plan').catch(() => {
          toast({ type: 'error', title: 'Footing gardé', message: 'Annule-le depuis sa page si tu fais le test ce jour-là.' })
        })
      }
      notifyTrainingSessionUpdated()
      toast({ type: 'success', title: 'Test programmé', message: 'Il est dans ton Plan. Envoie-le à ta montre depuis sa page.' })
      setSuggestion(null)
      openSessionPage(sessionId)
    } catch (reason) {
      toast({ type: 'error', title: 'Test non programmé', message: reason instanceof Error ? reason.message : 'Réessaie.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Test proposé" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-[18px] py-3.5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <FlaskConical className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[var(--oc-accent)]">{waiting ? 'Bientôt, ton premier test' : 'Le bon moment pour un test'}</p>
          <h2 className="text-[17px] font-bold leading-snug text-[var(--oc-text)]">{current.title}</h2>
          <p className="mt-1 text-[14px] leading-snug text-[var(--oc-text-secondary)]">{placementLine(current)} {current.why}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {!waiting && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void schedule()}
            className="min-h-10 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Programmation…' : 'Programmer le test'}
          </button>
        )}
        <button type="button" onClick={() => openPath('/library?family=tests')} className="oc-tap text-[14px] font-semibold text-[var(--oc-accent)]">
          Voir le test
        </button>
        {!waiting && (
          <button type="button" onClick={dismiss} className="oc-tap text-[14px] font-medium text-[var(--oc-text-secondary)]">
            Pas maintenant
          </button>
        )}
      </div>
    </section>
  )
}
