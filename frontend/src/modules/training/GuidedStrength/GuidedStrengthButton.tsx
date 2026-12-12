/** Lance (ou reprend) le renforcement guidé depuis la page d'une séance. */

import { Play } from 'lucide-react'
import { useState } from 'react'

import type { StrengthExercise } from '../sessionGuidanceApi'
import { isFutureTrainingSession } from '../TrainingDetails/utils'
import type { TrainingSession } from '../types'

import { GuidedStrength } from './GuidedStrength'
import { loadProgress } from './guidedSteps'


export function GuidedStrengthButton({ session, exercises, onComplete }: {
  session: TrainingSession
  exercises: StrengthExercise[]
  onComplete: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  if (session.status !== 'planned' || exercises.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--oc-accent)] px-4 text-[15px] font-bold text-white"
      >
        <Play className="h-4 w-4" aria-hidden="true" />
        {loadProgress(session.id, exercises) ? 'Reprendre la séance guidée' : 'Lancer la séance guidée'}
      </button>
      {open && (
        <GuidedStrength
          sessionId={session.id}
          title={session.title}
          exercises={exercises}
          canComplete={!isFutureTrainingSession(session.date)}
          onComplete={onComplete}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
