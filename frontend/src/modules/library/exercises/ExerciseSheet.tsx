/** Fiche d'un exercice : dessin, muscles, versions, comment le faire. */

import { MuscleBody } from '../../../components/body/MuscleBody'
import { Heart } from 'lucide-react'

import { ExerciseDrawing } from '../../exercises/ExerciseDrawing'
import type { SessionPreference, SessionPreferences } from '../libraryApi'
import { PreferenceToggles } from '../PreferenceToggles'
import type { CatalogExercise, CatalogLabels } from './exerciseCatalogApi'
import { availableWith, equipmentLabel, progressionChain } from './exerciseFilters'

const DOSE: Record<CatalogExercise['dose'], string> = {
  reps: 'En répétitions',
  time: 'En temps tenu',
  distance: 'Sur une distance',
}

export function ExerciseSheet({ exercise, byName, labels, owned, preferences, onPreference, onOpen }: {
  exercise: CatalogExercise
  byName: Map<string, CatalogExercise>
  labels: CatalogLabels
  owned: string[]
  preferences: SessionPreferences
  onPreference: (name: string, next: SessionPreference | null) => void
  onOpen: (name: string) => void
}) {
  const chain = progressionChain(exercise, byName)
  const muscles = Object.entries(exercise.muscles).sort((a, b) => b[1] - a[1])
  const avoid = exercise.avoid ? exercise.avoid.charAt(0).toUpperCase() + exercise.avoid.slice(1) : ''
  const facts = [
    labels.patterns[exercise.pattern] ?? exercise.pattern,
    labels.levels[String(exercise.level)] ?? `Niveau ${exercise.level}`,
    equipmentLabel(exercise, labels.equipment),
    DOSE[exercise.dose],
    exercise.unilateral ? 'Une jambe ou un bras à la fois' : null,
    exercise.impact ? 'Avec impacts' : null,
    ...exercise.tags.map(tag => labels.tags[tag] ?? tag),
  ].filter((item): item is string => Boolean(item))

  return (
    <div className="space-y-4">
      <ExerciseDrawing name={exercise.name} className="mx-auto w-full max-w-[320px]" />
      <div className="flex flex-wrap gap-1.5">
        {facts.map(fact => (
          <span key={fact} className="rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-medium text-[var(--oc-accent)]">{fact}</span>
        ))}
      </div>
      {!availableWith(exercise, owned) && (
        <p className="rounded-[12px] bg-[var(--oc-surface-muted)] p-3 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
          Il te faut : {equipmentLabel(exercise, labels.equipment).toLowerCase()}. Ajoute-le à ton matériel si tu l'as.
        </p>
      )}

      <section aria-label="Muscles travaillés" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <h3 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Muscles travaillés</h3>
        <div className="mt-3 flex justify-center">
          <MuscleBody muscles={exercise.muscles} className="h-[150px]" label={`Muscles travaillés par ${exercise.name}, de face et de dos`} />
        </div>
        <ul className="mt-3 space-y-2">
          {muscles.map(([key, weight]) => (
            <li key={key} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-center gap-3">
              <span className={`truncate text-[14px] ${weight >= 1 ? 'font-bold text-[var(--oc-text)]' : 'text-[var(--oc-text-secondary)]'}`}>{labels.muscles[key] ?? key}</span>
              <span className="h-2 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]">
                <span className={`block h-full rounded-full ${weight >= 1 ? 'bg-[var(--oc-accent)]' : 'bg-[var(--oc-neutral-mark)]'}`} style={{ width: `${Math.round(Math.min(1, weight) * 100)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      {chain.length > 1 && (
        <section aria-label="Versions" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
          <h3 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Du plus facile au plus dur</h3>
          <ol className="mt-2 space-y-1.5">
            {chain.map((item, index) => {
              const current = item.name === exercise.name
              return (
                <li key={item.name} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${current ? 'bg-[var(--oc-accent-solid)] text-white' : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}>{index + 1}</span>
                  {current
                    ? <span className="min-w-0 text-[14px] font-bold text-[var(--oc-text)]">{item.name} <span className="font-normal text-[var(--oc-muted)]">(celui-ci)</span></span>
                    : <button type="button" onClick={() => onOpen(item.name)} className="oc-tap min-w-0 text-left text-[14px] font-semibold text-[var(--oc-accent)]">{item.name}</button>}
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {exercise.how && (
        <section aria-label="À faire" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
          <h3 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-accent)]">À faire</h3>
          <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{exercise.how}</p>
          <p className="mt-2 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]"><span className="font-semibold text-[var(--oc-text)]">Souffle : </span>{exercise.breath}</p>
        </section>
      )}
      {avoid && (
        <section aria-label="À éviter" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
          <h3 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-warning)]">À éviter</h3>
          <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{avoid}</p>
        </section>
      )}
      {exercise.joints.length > 0 && (
        <p className="text-[14px] leading-snug text-[var(--oc-muted)]">
          Sollicite : {exercise.joints.map(key => (labels.joints[key] ?? key).toLowerCase()).join(', ')}.
        </p>
      )}
      <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--oc-surface-muted)] p-3">
        <p className="flex min-w-0 items-center gap-1.5 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
          <Heart className="h-4 w-4 shrink-0" aria-hidden="true" /> le coach le proposera plus souvent ; ⊘ plus jamais.
        </p>
        <PreferenceToggles name={exercise.name} value={preferences[exercise.name]} onChange={onPreference} />
      </div>
    </div>
  )
}
