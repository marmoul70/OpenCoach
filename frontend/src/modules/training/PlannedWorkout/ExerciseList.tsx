/** Exercices d'un renforcement : dessin et dose ; comment faire s'ouvre au toucher. */

import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { ExerciseDrawing } from '../../exercises/ExerciseDrawing'
import type { SessionGuidance } from '../sessionGuidanceApi'

import { listExercises, listWarmup, type Exercise } from './exercises'

/** « 60 à 90 s », lu dans la consigne. */
function restBetweenSets(guidance: SessionGuidance): string | null {
  return /Récupération (\d+(?: à \d+)? (?:s|min))/.exec(guidance.main_set[0]?.description ?? '')?.[1] ?? null
}

export function ExerciseList({ guidance, title }: { guidance: SessionGuidance, title: string }) {
  const [open, setOpen] = useState<Exercise | null>(null)
  const rest = restBetweenSets(guidance)
  const warmup = listWarmup(guidance)

  return (
    <>
      {warmup.length > 0 ? (
        <>
          <h3 className="text-[14px] font-bold text-[var(--oc-text)]">Échauffement · 4 min</h3>
          <p className="text-[14px] leading-[1.45] text-[var(--oc-muted)]">Enchaîné, sans matériel : 10 s pour passer d’un exercice à l’autre.</p>
          <Rows exercises={warmup} small onOpen={setOpen} />
          <h3 className="mt-3 text-[14px] font-bold text-[var(--oc-text)]">La séance</h3>
        </>
      ) : guidance.warmup.length > 0 && (
        <p className="text-[14px] leading-[1.45] text-[var(--oc-muted)]">Avant : 2 à 3 min de mobilité.</p>
      )}
      {rest && <p className="text-[14px] leading-[1.45] text-[var(--oc-muted)]">Entre les séries : {rest}.</p>}
      <Rows exercises={listExercises(guidance)} onOpen={setOpen} />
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


function Rows({ exercises, small = false, onOpen }: { exercises: Exercise[], small?: boolean, onOpen: (exercise: Exercise) => void }) {
  return (
    <ol className="mt-1 divide-y divide-[var(--oc-border)]">
      {exercises.map((exercise, index) => (
        <li key={`${exercise.name}-${index}`}>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => onOpen(exercise)}
            className={`flex w-full items-center gap-3 py-1.5 text-left ${small ? 'min-h-[52px]' : 'min-h-[66px]'}`}
          >
            <ExerciseDrawing name={exercise.name} className={`shrink-0 ${small ? 'w-[48px]' : 'w-[64px]'}`} />
            <span className="min-w-0 flex-1">
              <strong className="block text-[15px] leading-tight tracking-[-0.01em] text-[var(--oc-text)]">{exercise.name}</strong>
              {exercise.dose && <span className={`block font-bold tabular-nums ${small ? 'text-[14px] text-[var(--oc-text-secondary)]' : 'text-[15px] text-[var(--oc-accent)]'}`}>{exercise.dose}</span>}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ol>
  )
}
