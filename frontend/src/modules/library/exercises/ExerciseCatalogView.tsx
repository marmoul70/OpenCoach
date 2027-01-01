/**
 * Onglet « Exercices » de la bibliothèque : tout le catalogue du moteur, filtré par
 * muscle, matériel et niveau. Un exercice touché ouvre sa fiche dans un panneau
 * (dessin, muscles, versions plus facile et plus dure, comment le faire).
 */

import { ChevronDown, ChevronRight, Dumbbell, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import type { SessionPreference, SessionPreferences } from '../libraryApi'
import { PreferenceToggles } from '../PreferenceToggles'
import {
  fetchExerciseCatalog,
  fetchStrengthEquipment,
  saveStrengthEquipment,
  type CatalogExercise,
  type ExerciseCatalog,
} from './exerciseCatalogApi'
import { EMPTY_FILTER, equipmentLabel, filterExercises, primaryLabel, type ExerciseFilter } from './exerciseFilters'
import { ExerciseSheet } from './ExerciseSheet'
import { EquipmentPanel } from './EquipmentPanel'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'
import { useRemembered } from '../../../core/cache/remembered'

const SELECT = 'h-12 w-full appearance-none rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-3 pr-9 text-[16px] font-semibold text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none lg:text-[15px]'

export function ExerciseCatalogView({ preferences, onPreference }: {
  preferences: SessionPreferences
  onPreference: (name: string, next: SessionPreference | null) => void
}) {
  const [catalog, setCatalog] = useRemembered<ExerciseCatalog | null>('exercise-catalog', null)
  const [error, setError] = useState<string | null>(null)
  const [owned, setOwned] = useRemembered<string[]>('strength-equipment', [])
  const [filter, setFilter] = useState<ExerciseFilter>(EMPTY_FILTER)
  const [opened, setOpened] = useState<string | null>(() => new URLSearchParams(window.location.search).get('exercise'))
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let active = true
    fetchExerciseCatalog()
      .then(result => { if (active) setCatalog(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    fetchStrengthEquipment()
      .then(result => { if (active) setOwned(result) })
      .catch(() => { /* matériel inconnu : tout reste consultable */ })
    return () => { active = false }
  }, [setCatalog, setOwned])

  const byName = useMemo(() => new Map((catalog?.exercises ?? []).map(item => [item.name, item])), [catalog])
  const shown = useMemo(
    () => catalog ? filterExercises(catalog.exercises, filter, owned, catalog.labels.muscles) : [],
    [catalog, filter, owned],
  )

  if (error) return <ErrorText>{error}</ErrorText>
  if (!catalog) return <LoadingLines />
  const { labels } = catalog
  const openedExercise = opened ? byName.get(opened) : undefined
  const ownedText = owned.length === 0 ? 'Rien : poids du corps et charge maison (pack d’eau, sac à dos)' : owned.map(key => labels.equipment[key] ?? key).join(', ')

  async function saveOwned(next: string[]) {
    const saved = await saveStrengthEquipment(next)
    setOwned(saved)
    setEditing(false)
  }

  return (
    <div className="space-y-3">
      <section aria-label="Ton matériel" className="flex items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Dumbbell className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-bold text-[var(--oc-text)]">Ton matériel</span>
          <span className="block text-[13px] leading-snug text-[var(--oc-muted)]">{ownedText}</span>
        </span>
        <button type="button" onClick={() => setEditing(true)} className="oc-tap shrink-0 text-[14px] font-semibold text-[var(--oc-accent)]">Modifier</button>
      </section>

      <label className="flex h-12 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 focus-within:border-[var(--oc-accent)]">
        <Search className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
        <input
          type="search"
          value={filter.query}
          onChange={event => setFilter({ ...filter, query: event.target.value })}
          placeholder="Chercher un exercice, un muscle"
          aria-label="Chercher un exercice"
          className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)] lg:text-[15px]"
        />
      </label>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-3">
        <FilterSelect label="Muscle" value={filter.muscle} onChange={muscle => setFilter({ ...filter, muscle })}>
          <option value="">Tous les muscles</option>
          {Object.entries(labels.muscles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </FilterSelect>
        <FilterSelect label="Matériel" value={filter.equipment} onChange={equipment => setFilter({ ...filter, equipment: equipment as ExerciseFilter['equipment'] })}>
          <option value="">Tout le matériel</option>
          <option value="mine">Avec mon matériel</option>
          <option value="none">Sans matériel</option>
        </FilterSelect>
        <FilterSelect label="Niveau" value={String(filter.level)} onChange={level => setFilter({ ...filter, level: Number(level) })}>
          <option value="0">Tous les niveaux</option>
          {Object.entries(labels.levels).map(([key, label]) => <option key={key} value={key}>{key === '3' ? label : `Jusqu'à ${label.toLowerCase()}`}</option>)}
        </FilterSelect>
      </div>

      <p className="px-1 text-[13px] text-[var(--oc-muted)]">{shown.length} {shown.length > 1 ? 'exercices' : 'exercice'}</p>
      {shown.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">Aucun exercice ne correspond à ces filtres.</p>
      ) : (
        <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
          {shown.map(exercise => (
            <li key={exercise.name} className="flex items-center gap-2 border-t border-[var(--oc-border)] pr-3 first:border-t-0">
              <button type="button" aria-haspopup="dialog" aria-label={`${exercise.name}, niveau ${exercise.level} sur 3`} onClick={() => setOpened(exercise.name)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 text-left transition hover:opacity-80">
                <LevelMark level={exercise.level} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-[var(--oc-text)]">{exercise.name}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-[var(--oc-muted)]">{primaryLabel(exercise, labels.muscles)} · {equipmentLabel(exercise, labels.equipment)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
              </button>
              <PreferenceToggles name={exercise.name} value={preferences[exercise.name]} onChange={onPreference} />
            </li>
          ))}
        </ul>
      )}

      {openedExercise && (
        <PagePanel eyebrow="Exercice" title={openedExercise.name} onClose={() => setOpened(null)}>
          <ExerciseSheet exercise={openedExercise} byName={byName} labels={labels} owned={owned} preferences={preferences} onPreference={onPreference} onOpen={setOpened} />
        </PagePanel>
      )}
      {editing && (
        <PagePanel eyebrow="Renforcement" title="Ton matériel" onClose={() => setEditing(false)}>
          <EquipmentPanel labels={labels.equipment} owned={owned} onSave={saveOwned} />
        </PagePanel>
      )}
    </div>
  )
}

function FilterSelect({ label, value, onChange, children }: {
  label: string
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
}) {
  return (
    <label className="relative block min-w-0">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={event => onChange(event.target.value)} className={SELECT}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
    </label>
  )
}

/** Niveau en trois barres montantes, remplies jusqu'au niveau de l'exercice. */
export function LevelMark({ level }: { level: number }) {
  return (
    <span role="img" aria-label={`Niveau ${level} sur 3`} className="flex h-6 w-6 shrink-0 items-end justify-center gap-[3px]">
      {[1, 2, 3].map(step => (
        <span
          key={step}
          className={`w-[5px] rounded-[2px] ${step <= level ? 'bg-[var(--oc-accent)]' : 'bg-[var(--oc-border-strong)]'}`}
          style={{ height: `${6 + step * 5}px` }}
        />
      ))}
    </span>
  )
}

export type { CatalogExercise }
