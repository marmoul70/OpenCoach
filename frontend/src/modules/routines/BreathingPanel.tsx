/** Exercices de respiration et repères pour respirer en courant. */

import { Play } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'

import { BreathingGuide } from './BreathingGuide'
import type { BreathingContent, BreathingExercise } from './routinesApi'

function rhythm(exercise: BreathingExercise): string {
  return [
    `inspire ${exercise.inhale} s`,
    exercise.hold > 0 && `garde ${exercise.hold} s`,
    `expire ${exercise.exhale} s`,
    exercise.hold_after > 0 && `vide ${exercise.hold_after} s`,
  ].filter(Boolean).join(', ')
}

export function BreathingPanel({ content, onClose }: { content: BreathingContent; onClose: () => void }) {
  const [running, setRunning] = useState<BreathingExercise | null>(null)

  return (
    <>
      <PagePanel eyebrow="Respiration" title="Bien respirer" onClose={onClose}>
        <div className="space-y-6">
          <section aria-label="Exercices guidés" className="space-y-2.5">
            {content.exercises.map(exercise => (
              <article key={exercise.key} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[15px] font-semibold text-[var(--oc-text)]">{exercise.name}</h3>
                  <p className="shrink-0 text-[14px] tabular-nums text-[var(--oc-muted)]">{exercise.minutes} min</p>
                </div>
                <p className="mt-1 text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">{exercise.focus}</p>
                <p className="mt-1 text-[13px] text-[var(--oc-muted)]">Rythme : {rhythm(exercise)}</p>
                <button
                  type="button"
                  onClick={() => setRunning(exercise)}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[14px] font-bold text-white"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />Commencer
                </button>
              </article>
            ))}
          </section>

          <section aria-label="Respirer en courant">
            <h3 className="text-[17px] font-bold text-[var(--oc-text)]">Respirer en courant</h3>
            <dl className="mt-2 divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4">
              {content.running_tips.map(tip => (
                <div key={tip.title} className="py-3">
                  <dt className="text-[15px] font-semibold text-[var(--oc-text)]">{tip.title}</dt>
                  <dd className="mt-0.5 text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">{tip.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </PagePanel>
      {running && <BreathingGuide exercise={running} onClose={() => setRunning(null)} />}
    </>
  )
}
