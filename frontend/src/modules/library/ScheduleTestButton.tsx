/**
 * Bibliothèque → Tests de terrain : choisir un jour et programmer le test. La séance
 * s'ajoute au Plan (« en plus »), puis sa page s'ouvre pour l'envoyer à la montre.
 */

import { CalendarPlus } from 'lucide-react'
import { useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { localDay } from '../../core/checkin/offlineQueue'
import { notifyTrainingSessionUpdated } from '../../core/events/training'
import { scheduleFieldTest } from '../../core/training/fieldTestApi'
import { openSessionPage } from '../training/sessionRoute'
import { Field, INPUT } from '../races/formStyles'

export function ScheduleTestButton({ test }: { test: string }) {
  const { toast } = useToast()
  const today = localDay()
  const [day, setDay] = useState(today)
  const [busy, setBusy] = useState(false)

  async function schedule() {
    setBusy(true)
    try {
      const sessionId = await scheduleFieldTest(test, day)
      notifyTrainingSessionUpdated()
      toast({ type: 'success', title: 'Test programmé', message: 'Il est dans ton Plan. Envoie-le à ta montre depuis sa page.' })
      openSessionPage(sessionId)
    } catch (reason) {
      toast({ type: 'error', title: 'Test non programmé', message: reason instanceof Error ? reason.message : 'Réessaie.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-[14px] border border-[var(--oc-border)] p-3">
      <Field label="Le jour du test">
        <input className={INPUT} type="date" min={today} value={day} onChange={event => event.target.value && setDay(event.target.value)} />
      </Field>
      <button
        type="button"
        disabled={busy}
        onClick={() => void schedule()}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-semibold text-white disabled:opacity-60"
      >
        <CalendarPlus className="h-4 w-4" aria-hidden="true" /> {busy ? 'Programmation…' : 'Programmer ce test'}
      </button>
    </div>
  )
}
