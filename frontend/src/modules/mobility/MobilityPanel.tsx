/** Contenu d'une séance de souplesse (ou de gammes) et lancement du mode guidé. */

import { Play } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { ExerciseDrawing } from '../exercises/ExerciseDrawing'
import { GuidedStrength } from '../training/GuidedStrength/GuidedStrength'
import type { GuidedPace } from '../training/GuidedStrength/guidedSteps'

import type { MobilityRoutine } from './mobilityApi'
import { MOBILITY_KIND, type RoutineKind } from './routineKind'

export function MobilityPanel({ routines, initial, reason, changeSeconds, kind = MOBILITY_KIND, onClose }: {
  routines: MobilityRoutine[]
  initial: string
  reason?: string
  changeSeconds: number
  kind?: RoutineKind
  onClose: () => void
}) {
  const [selected, setSelected] = useState(initial)
  const [running, setRunning] = useState(false)
  const [pace] = useState<GuidedPace>({ restSeconds: changeSeconds, flowing: true, ...kind.pace })
  const routine = routines.find(item => item.key === selected) ?? routines[0]
  const save = kind.save

  return (
    <>
      <PagePanel eyebrow={`${kind.label} · environ ${routine.minutes} min`} title={routine.name} onClose={onClose}>
        <div className="space-y-5">
          <div className="space-y-2 text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">
            <p>{routine.focus}</p>
            {reason && selected === initial && <p>{reason}</p>}
            <p>{kind.advice}</p>
          </div>

          <button
            type="button"
            onClick={() => setRunning(true)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white"
          >
            <Play className="h-4 w-4" aria-hidden="true" />Commencer
          </button>

          <ol className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4">
            {routine.exercises.map(exercise => (
              <li key={exercise.name} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[15px] font-semibold text-[var(--oc-text)]">{exercise.name}</p>
                  <p className="shrink-0 text-[14px] tabular-nums text-[var(--oc-muted)]">
                    {exercise.sets > 1 && `${exercise.sets} × `}{exercise.reps}
                  </p>
                </div>
                <div className="mt-1 flex items-start gap-3">
                  <ExerciseDrawing name={exercise.name} className="w-[116px] shrink-0" />
                  <p className="min-w-0 flex-1 text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">{exercise.how}</p>
                </div>
              </li>
            ))}
          </ol>

          <section aria-label={kind.others}>
            <h3 className="text-[14px] font-semibold text-[var(--oc-muted)]">Plutôt une autre ?</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {routines.filter(item => item.key !== routine.key).map(item => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelected(item.key)}
                  className="min-h-11 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[14px] font-semibold text-[var(--oc-text)] hover:bg-[var(--oc-surface-hover)]"
                >
                  {item.name} · {item.minutes} min
                </button>
              ))}
            </div>
          </section>
        </div>
      </PagePanel>

      {running && (
        <GuidedStrength
          sessionId={`mobility:${routine.key}`}
          title={routine.name}
          exercises={routine.exercises}
          canComplete={save !== undefined}
          pace={pace}
          onComplete={async () => {
            await save?.(routine.key)
            onClose()
          }}
          onClose={() => setRunning(false)}
        />
      )}
    </>
  )
}
