/** Exercices d'un renforcement : dessin et dose ; comment faire s'ouvre au toucher. */

import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { ExerciseDrawing } from '../../exercises/ExerciseDrawing'
import type { SessionGuidance } from '../sessionGuidanceApi'

import { listExercises, type Exercise } from './exercises'

/** « 60 à 90 s », lu dans la consigne. */
function restBetweenSets(guidance: SessionGuidance): string | null {
  return /Récupération (\d+(?: à \d+)? (?:s|min))/.exec(guidance.main_set[0]?.description ?? '')?.[1] ?? null
}

export function ExerciseList({ guidance, title }: { guidance: SessionGuidance, title: string }) {
  const [open, setOpen] = useState<Exercise | null>(null)
  const rest = restBetweenSets(guidance)

  return (
    <>
      <p className="text-[14px] leading-[1.45] text-[var(--oc-muted)]">
        {guidance.warmup.length > 0 && 'Avant : 2 à 3 min de mobilité. '}
        {rest && `Entre les séries : ${rest}.`}
      </p>
      <ol className="mt-1 divide-y divide-[var(--oc-border)]">
        {listExercises(guidance).map((exercise, index) => (
          <li key={`${exercise.name}-${index}`}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(exercise)}
              className="flex min-h-[66px] w-full items-center gap-3 py-1.5 text-left"
            >
              <ExerciseDrawing name={exercise.name} className="w-[64px] shrink-0" />
              <span className="min-w-0 flex-1">
                <strong className="block text-[15px] leading-tight tracking-[-0.01em] text-[var(--oc-text)]">{exercise.name}</strong>
                {exercise.dose && <span className="block text-[15px] font-bold tabular-nums text-[var(--oc-accent)]">{exercise.dose}</span>}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      {open && (
        <PagePanel eyebrow={title} title={open.name} onClose={() => setOpen(null)}>
          <div className="p-1 pb-6">
            <ExerciseDrawing name={open.name} className="mx-auto w-[240px]" />
            {open.dose && <p className="mt-3 text-[24px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-accent)]">{open.dose}</p>}
            <dl className="mt-2 space-y-4 text-[15px] leading-[1.55]">
              {([['À faire', open.how], ['À éviter', open.avoid], ['Souffle', open.breath]] as const).map(([label, text]) => text && (
                <div key={label}>
                  <dt className="font-bold text-[var(--oc-text)]">{label}</dt>
                  <dd className="text-[var(--oc-text-secondary)]">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </PagePanel>
      )}
    </>
  )
}
