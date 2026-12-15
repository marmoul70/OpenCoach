/** Exercices d'une séance, un par ligne : dose, dessin, comment faire. */

import { ExerciseDrawing } from '../exercises/ExerciseDrawing'

import type { ExerciseText } from './exerciseText'

export function ExerciseSteps({ text }: { text: ExerciseText }) {
  return (
    <div className="space-y-3 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
      {text.intro && <p>{text.intro}</p>}
      <ol className="divide-y divide-[var(--oc-border)] rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
        {text.exercises.map((exercise, index) => (
          <li key={`${exercise.name}-${index}`} className="px-3 py-3">
            <div className="flex items-center gap-3">
              <ExerciseDrawing name={exercise.name} className="w-[64px] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold leading-snug text-[var(--oc-text)]">{exercise.name}</p>
                {exercise.dose && <p className="text-[13px] font-semibold tabular-nums text-[var(--oc-accent)]">{exercise.dose}</p>}
              </div>
            </div>
            {exercise.how && <p className="mt-2">{exercise.how}</p>}
            {exercise.avoid && <p className="mt-1 text-[var(--oc-text-secondary)]"><b>À éviter :</b> {exercise.avoid}</p>}
          </li>
        ))}
      </ol>
      {text.outro && <p>{text.outro}</p>}
    </div>
  )
}
