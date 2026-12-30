/** Choisir un exercice du catalogue à ajouter à sa séance. */

import { ChevronDown, Plus, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { fetchExerciseCatalog, fetchStrengthEquipment, type CatalogExercise, type ExerciseCatalog } from '../exercises/exerciseCatalogApi'
import { EMPTY_FILTER, equipmentLabel, filterExercises, primaryLabel } from '../exercises/exerciseFilters'
import { ExercisePeekButton } from '../exercises/ExercisePeek'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'

export function ExercisePicker({ taken, onPick, onClose }: {
  taken: string[]
  onPick: (exercise: CatalogExercise) => void
  onClose: () => void
}) {
  const [catalog, setCatalog] = useState<ExerciseCatalog | null>(null)
  const [owned, setOwned] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [mine, setMine] = useState(true)

  useEffect(() => {
    let active = true
    fetchExerciseCatalog()
      .then(result => { if (active) setCatalog(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    fetchStrengthEquipment().then(result => { if (active) setOwned(result) }).catch(() => undefined)
    return () => { active = false }
  }, [])

  const shown = useMemo(() => catalog
    ? filterExercises(catalog.exercises, { ...EMPTY_FILTER, query, muscle, equipment: mine ? 'mine' : '' }, owned, catalog.labels.muscles)
      .filter(item => !taken.includes(item.name))
    : [], [catalog, query, muscle, mine, owned, taken])

  return (
    <PagePanel eyebrow="Ajouter" title="Un exercice" onClose={onClose}>
      {error && <ErrorText>{error}</ErrorText>}
      {!catalog && !error && <LoadingLines />}
      {catalog && (
        <div className="space-y-3">
          <label className="flex h-12 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 focus-within:border-[var(--oc-accent)]">
            <Search className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Pompes, fentes, gainage…" aria-label="Chercher un exercice" className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)]" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="relative block min-w-0">
              <span className="sr-only">Muscle</span>
              <select value={muscle} onChange={event => setMuscle(event.target.value)} className="h-12 w-full appearance-none rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-3 pr-9 text-[16px] font-semibold text-[var(--oc-text)]">
                <option value="">Tous les muscles</option>
                {Object.entries(catalog.labels.muscles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
            </label>
            <button type="button" aria-pressed={mine} onClick={() => setMine(!mine)} className={`h-12 rounded-[12px] border px-3 text-[14px] font-semibold ${mine ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'border-[var(--oc-border)] text-[var(--oc-text)]'}`}>
              Avec mon matériel
            </button>
          </div>
          <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
            {shown.map(exercise => (
              <li key={exercise.name} className="flex items-center gap-2 border-t border-[var(--oc-border)] pr-3 first:border-t-0">
                <button type="button" onClick={() => onPick(exercise)} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left transition hover:opacity-80">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{exercise.name}</span>
                    <span className="block truncate text-[13px] text-[var(--oc-muted)]">{primaryLabel(exercise, catalog.labels.muscles)} · {equipmentLabel(exercise, catalog.labels.equipment)}</span>
                  </span>
                  <Plus className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                </button>
                <ExercisePeekButton name={exercise.name} />
              </li>
            ))}
            {shown.length === 0 && <li className="p-4 text-center text-[14px] text-[var(--oc-muted)]">Aucun exercice ne correspond.</li>}
          </ul>
        </div>
      )}
    </PagePanel>
  )
}
