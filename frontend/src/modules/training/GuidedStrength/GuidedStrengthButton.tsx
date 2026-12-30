/** Lance (ou reprend) le renforcement guidé depuis la page d'une séance. */

import { Play } from 'lucide-react'
import { useState } from 'react'

import type { StrengthExercise } from '../sessionGuidanceApi'
import { isFutureTrainingSession } from '../TrainingDetails/utils'
import type { TrainingSession } from '../types'

import { GuidedStrength, MuscleMap, ShareSummaryButton } from './GuidedStrength'
import { allDone, buildSteps, loadFinished, loadProgress } from './guidedSteps'
import { buildSummary } from './summaryImage'


export function GuidedStrengthButton({ session, exercises, warmup = [], onComplete }: {
  session: TrainingSession
  exercises: StrengthExercise[]
  /** Échauffement guidé, enchaîné avant la première série. */
  warmup?: StrengthExercise[]
  onComplete: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  if (session.status === 'completed' && exercises.length > 0) return <FinishedSummary session={session} exercises={exercises} />
  if (session.status !== 'planned' || exercises.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white"
      >
        <Play className="h-4 w-4" aria-hidden="true" />
        {loadProgress(session.id, exercises) ? 'Reprendre la séance guidée' : 'Lancer la séance guidée'}
      </button>
      {open && (
        <GuidedStrength
          sessionId={session.id}
          title={session.title}
          exercises={exercises}
          warmup={warmup}
          canComplete={!isFutureTrainingSession(session.date)}
          onComplete={onComplete}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}


/** Séance faite : muscles travaillés et image à partager, d'après la séance guidée si elle a servi sur cet appareil. */
function FinishedSummary({ session, exercises }: { session: TrainingSession; exercises: StrengthExercise[] }) {
  const steps = buildSteps(exercises)
  const saved = loadFinished(session.id, exercises)
  const summary = buildSummary(session.title, exercises, steps, saved ?? allDone(steps))
  if (!saved) summary.date = new Date(`${session.date}T12:00:00`)
  if (summary.mainMuscles.length === 0) return null
  return (
    <div className="mb-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <MuscleMap summary={summary} bare />
      <p className="mt-2 text-[13px] leading-snug text-[var(--oc-muted)]">
        {saved ? 'D’après les séries faites pendant la séance guidée.' : 'D’après toutes les séries prévues.'}
      </p>
      <div className="mt-3"><ShareSummaryButton summary={summary} /></div>
    </div>
  )
}
