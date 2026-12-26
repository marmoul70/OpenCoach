/** « La composer moi-même » : choisir ses exercices, leurs séries et répétitions, leur ordre. */

import { ArrowDown, ArrowUp, Minus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import type { StrengthExercise } from '../../training/sessionGuidanceApi'
import { defaultReps, estimateMinutes, moveItem } from './builderRules'
import { ExercisePicker } from './ExercisePicker'

const ICON = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-text-secondary)] disabled:opacity-30'

export function ComposeForm({ name, exercises, onChange, onNameChange }: {
  name: string
  exercises: StrengthExercise[]
  onChange: (next: StrengthExercise[]) => void
  onNameChange: (next: string) => void
}) {
  const [picking, setPicking] = useState(false)

  function update(index: number, patch: Partial<StrengthExercise>) {
    onChange(exercises.map((item, position) => position === index ? { ...item, ...patch } : item))
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-[var(--oc-text)]">Nom de la séance</span>
        <input
          value={name}
          maxLength={120}
          onChange={event => onNameChange(event.target.value)}
          placeholder="Ma séance jambes"
          className="h-12 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none"
        />
      </label>

      {exercises.length > 0 && (
        <p className="text-[14px] text-[var(--oc-text-secondary)]">
          <span className="font-bold tabular-nums text-[var(--oc-text)]">≈ {estimateMinutes(exercises)} min</span> · {exercises.length} {exercises.length > 1 ? 'exercices' : 'exercice'}, en circuit : 15 s de transition, 90 s de pause entre deux tours
        </p>
      )}

      <ol className="space-y-2">
        {exercises.map((exercise, index) => (
          <li key={exercise.name} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3">
            <div className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]">{index + 1}</span>
              <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-[var(--oc-text)]">{exercise.name}</span>
              <button type="button" aria-label={`Monter : ${exercise.name}`} disabled={index === 0} onClick={() => onChange(moveItem(exercises, index, -1))} className={ICON}><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label={`Descendre : ${exercise.name}`} disabled={index === exercises.length - 1} onClick={() => onChange(moveItem(exercises, index, 1))} className={ICON}><ArrowDown className="h-4 w-4" /></button>
              <button type="button" aria-label={`Retirer : ${exercise.name}`} onClick={() => onChange(exercises.filter((_, position) => position !== index))} className={ICON}><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <div className="flex items-center gap-1.5" role="group" aria-label={`Séries : ${exercise.name}`}>
                <button type="button" aria-label="Une série de moins" disabled={exercise.sets <= 1} onClick={() => update(index, { sets: exercise.sets - 1 })} className={ICON}><Minus className="h-4 w-4" /></button>
                <span className="w-16 text-center text-[15px] font-bold tabular-nums text-[var(--oc-text)]">{exercise.sets} série{exercise.sets > 1 ? 's' : ''}</span>
                <button type="button" aria-label="Une série de plus" disabled={exercise.sets >= 10} onClick={() => update(index, { sets: exercise.sets + 1 })} className={ICON}><Plus className="h-4 w-4" /></button>
              </div>
              <label className="block min-w-0">
                <span className="sr-only">Répétitions ou durée : {exercise.name}</span>
                <input
                  value={exercise.reps}
                  maxLength={100}
                  onChange={event => update(index, { reps: event.target.value })}
                  placeholder="10, 30 s, 8 par jambe"
                  className="h-11 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none"
                />
              </label>
            </div>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={() => setPicking(true)}
        disabled={exercises.length >= 12}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--oc-accent)] text-[15px] font-bold text-[var(--oc-accent)] disabled:opacity-50"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />Ajouter un exercice
      </button>
      <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Répétitions (« 12 »), temps tenu (« 30 s ») ou de chaque côté (« 10 par jambe ») : la séance guidée lance le chrono quand c'est un temps.</p>

      {picking && (
        <ExercisePicker
          taken={exercises.map(item => item.name)}
          onPick={exercise => {
            onChange([...exercises, { name: exercise.name, sets: 3, reps: defaultReps(exercise), how: exercise.how, avoid: exercise.avoid, breath: exercise.breath }])
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}
