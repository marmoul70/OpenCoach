import '../../training/TrainingDetailsV3.css'

import { useEffect, useState } from 'react'
import { ClipboardCheck } from 'lucide-react'

import type { ActivityLinkedSession } from '../../../core/activities'
import {
  fetchTrainingSessionDebrief,
  type SessionExecutionDebrief,
} from '../../../core/training/api'
import {
  fetchSessionGuidance,
  type SessionGuidance,
} from '../../training/sessionGuidanceApi'
import { DetailRow } from '../../../components/ui/DetailPanel'
import { openSessionPage } from '../../training/sessionRoute'
import { DebriefSection } from '../../training/TrainingDetails/DebriefSection'
import { SessionContext } from '../../training/PlannedWorkout/SessionContext'
import { ExerciseList } from '../../training/PlannedWorkout/ExerciseList'
import { listExercises } from '../../training/PlannedWorkout/exercises'
import { StepList } from '../../training/PlannedWorkout/StepList'
import { GuidanceState } from '../../training/TrainingDetails/parts'

import { CARD, CARD_TITLE } from './styles'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${value}T12:00:00`))
}

/** Séance du coach associée : débrief de l'exécution et consignes données. */
export function LinkedSessionCard({ session }: { session: ActivityLinkedSession | null | undefined }) {
  const [debrief, setDebrief] = useState<SessionExecutionDebrief | null>(null)
  const [loadingDebrief, setLoadingDebrief] = useState(true)
  const [guidance, setGuidance] = useState<SessionGuidance | null>(null)
  const [guidanceError, setGuidanceError] = useState<string | null>(null)
  const [loadingGuidance, setLoadingGuidance] = useState(true)
  const sessionId = session?.id

  useEffect(() => {
    if (!sessionId) return
    let active = true
    setLoadingDebrief(true)
    setLoadingGuidance(true)
    fetchTrainingSessionDebrief(sessionId)
      .then(value => { if (active) setDebrief(value) })
      .catch(() => { if (active) setDebrief(null) })
      .finally(() => { if (active) setLoadingDebrief(false) })
    fetchSessionGuidance(sessionId)
      .then(value => { if (active) setGuidance(value) })
      .catch(reason => { if (active) setGuidanceError(reason instanceof Error ? reason.message : 'Consignes indisponibles.') })
      .finally(() => { if (active) setLoadingGuidance(false) })
    return () => { active = false }
  }, [sessionId])

  if (!session) return null

  return (
    <section className={CARD} aria-label="Séance associée">
      <div className="flex items-center gap-2">
        <ClipboardCheck className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h2 className={CARD_TITLE}>Séance du coach</h2>
      </div>
      <p className="mt-3 text-base font-bold text-[var(--oc-text)]">{session.title}</p>
      <p className="text-[13px] capitalize text-[var(--oc-muted)]">{formatDate(session.date)}</p>
      <button
        type="button"
        onClick={() => openSessionPage(session.id)}
        className="oc-tap mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]"
      >
        Voir la séance
      </button>

      <div className="mt-4">
        <h3 className="text-[13px] font-bold text-[var(--oc-muted)]">Débrief de la séance</h3>
        <div className="mt-2">
          {loadingDebrief || debrief
            ? <DebriefSection loading={loadingDebrief} debrief={debrief} tone="surface" />
            : <p className="text-sm text-[var(--oc-muted)]">Pas encore de débrief pour cette séance.</p>}
        </div>
      </div>

      <DetailRow label="Consignes données par le coach" eyebrow="Séance du coach" title={session.title} className="mt-4">
        <GuidanceState loading={loadingGuidance} guidance={guidance} error={guidanceError}>
          {value => (
            <div className="space-y-6">
              {listExercises(value).length > 0
                ? <ExerciseList guidance={value} title={session.title} />
                : <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-1"><StepList guidance={value} zone={2} onWatch={false} title={session.title} /></div>}
              <SessionContext guidance={value} />
            </div>
          )}
        </GuidanceState>
      </DetailRow>
    </section>
  )
}
