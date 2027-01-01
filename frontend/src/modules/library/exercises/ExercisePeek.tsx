/**
 * Œil posé sur un exercice d'une séance (créée, composée, gardée ou faite) : ouvre
 * la fiche de la Bibliothèque dans un panneau (dessin, muscles, comment faire, souffle).
 * Le catalogue est chargé au premier œil touché, une seule fois.
 */

import { Eye } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { fetchSessionPreferences, saveSessionPreference, type SessionPreference, type SessionPreferences } from '../libraryApi'
import { fetchExerciseCatalog, fetchStrengthEquipment, type ExerciseCatalog } from './exerciseCatalogApi'
import { ExerciseSheet } from './ExerciseSheet'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'

interface PeekData {
  catalog: ExerciseCatalog
  owned: string[]
  preferences: SessionPreferences
}

let pending: Promise<PeekData> | null = null

function loadPeekData(): Promise<PeekData> {
  pending ??= Promise.all([
    fetchExerciseCatalog(),
    fetchStrengthEquipment().catch(() => []),
    fetchSessionPreferences().catch(() => ({})),
  ]).then(([catalog, owned, preferences]) => ({ catalog, owned, preferences }))
  pending.catch(() => { pending = null })
  return pending
}

/** `inline` : le nom lui-même devient le bouton, avec un petit œil (listes déjà chargées de boutons). */
export function ExercisePeekButton({ name, inline = false }: { name: string, inline?: boolean }) {
  const [opened, setOpened] = useState<string | null>(null)
  const panel = opened && <ExercisePeekPanel name={opened} onOpen={setOpened} onClose={() => setOpened(null)} />
  if (inline) {
    return (
      <>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`Voir l’exercice : ${name}`}
          onClick={() => setOpened(name)}
          className="min-w-0 flex-1 text-left text-[15px] font-semibold leading-snug text-[var(--oc-text)]"
        >
          {name}<Eye className="ml-1.5 inline h-4 w-4 align-[-2px] text-[var(--oc-accent)]" aria-hidden="true" />
        </button>
        {panel}
      </>
    )
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Voir l’exercice : ${name}`}
        onClick={() => setOpened(name)}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-accent)]"
      >
        <Eye className="h-4 w-4" aria-hidden="true" />
      </button>
      {panel}
    </>
  )
}

function ExercisePeekPanel({ name, onOpen, onClose }: { name: string, onOpen: (name: string) => void, onClose: () => void }) {
  const [data, setData] = useState<PeekData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadPeekData()
      .then(result => { if (active) setData(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    return () => { active = false }
  }, [])

  const byName = useMemo(() => new Map((data?.catalog.exercises ?? []).map(item => [item.name, item])), [data])
  const exercise = byName.get(name)

  function changePreference(target: string, next: SessionPreference | null) {
    if (!data) return
    const previous = data.preferences
    const optimistic = { ...previous }
    if (next) optimistic[target] = next
    else delete optimistic[target]
    const update = (preferences: SessionPreferences) => {
      setData(current => current && { ...current, preferences })
      if (pending) pending = pending.then(value => ({ ...value, preferences }))
    }
    update(optimistic)
    saveSessionPreference(target, next).then(update).catch(() => update(previous))
  }

  return (
    <PagePanel eyebrow="Exercice" title={name} onClose={onClose}>
      {error ? <ErrorText>{error}</ErrorText>
        : !data ? <LoadingLines />
          : !exercise ? <p className="text-[14px] text-[var(--oc-muted)]">Pas de fiche pour cet exercice.</p>
            : <ExerciseSheet exercise={exercise} byName={byName} labels={data.catalog.labels} owned={data.owned} preferences={data.preferences} onPreference={changePreference} onOpen={onOpen} />}
    </PagePanel>
  )
}
