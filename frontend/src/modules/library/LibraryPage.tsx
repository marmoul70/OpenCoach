/**
 * Bibliothèque de séances : tout ce dont le coach dispose, par famille
 * (seuil 1 et 2, VMA, côtes, descentes, sorties longues, renforcement, souplesse).
 * Le contenu vient du moteur : il est toujours à jour.
 */

import { useEffect, useMemo, useState } from 'react'

import { Eye } from 'lucide-react'

import { SidePanel } from '../../components/ui/SidePanel'

import {
  fetchSessionLibrary,
  fetchSessionPreferences,
  saveSessionPreference,
  type LibraryExercise,
  type LibraryFamily,
  type SessionPreference,
  type SessionPreferences,
} from './libraryApi'
import { ExerciseDrawing } from '../exercises/ExerciseDrawing'
import { MobilityButton } from '../mobility/MobilityButton'
import { BreathingButton, DrillsButton } from '../routines/RoutineButtons'

import { FamilySelect } from './FamilySelect'
import { PreferenceToggles } from './PreferenceToggles'

const SHELL = 'mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10'

export function LibraryPage() {
  const [families, setFamilies] = useState<LibraryFamily[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string>('all')
  const [preferences, setPreferences] = useState<SessionPreferences>({})

  useEffect(() => {
    let active = true
    fetchSessionLibrary()
      .then(result => { if (active) setFamilies(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    fetchSessionPreferences()
      .then(result => { if (active) setPreferences(result) })
      .catch(() => { /* préférences indisponibles : la page reste consultable */ })
    return () => { active = false }
  }, [])

  function changePreference(name: string, next: SessionPreference | null) {
    const previous = preferences
    const optimistic = { ...preferences }
    if (next) optimistic[name] = next
    else delete optimistic[name]
    setPreferences(optimistic)
    saveSessionPreference(name, next)
      .then(setPreferences)
      .catch(reason => {
        setPreferences(previous)
        setError(reason instanceof Error ? reason.message : 'Préférence non enregistrée.')
      })
  }

  const total = useMemo(
    () => (families ?? []).reduce((sum, family) => sum + family.sessions.length, 0),
    [families],
  )
  const shown = (families ?? []).filter(family => selected === 'all' || family.key === selected)

  return (
    <main className={SHELL}>
      <header className="mb-5 lg:mb-7">
        <p className="text-[15px] font-medium text-[var(--oc-muted)]">Coach</p>
        <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
          Bibliothèque de séances
        </h1>
        {families && (
          <p className="mt-2 text-[15px] text-[var(--oc-muted)]">
            {total} séances dans {families.length} familles. Le coach choisit selon ta phase,
            ta prochaine course et le temps disponible. ♥ : il la proposera plus souvent ;
            ⊘ : il ne la proposera plus.
          </p>
        )}
      </header>

      {error && <p className="text-[14px] text-[var(--oc-danger)]">{error}</p>}
      {!families && !error && <p className="text-[14px] text-[var(--oc-muted)]">Chargement…</p>}

      {families && (
        <>
          <div className="mb-6">
            <FamilySelect
              value={selected}
              onChange={setSelected}
              options={[
                { key: 'all', short: 'Tout', title: 'Toutes les familles', count: total },
                ...families.map(family => ({
                  key: family.key,
                  short: FAMILY_SHORT[family.key] ?? shortTitle(family.title),
                  title: family.title.split(' — ')[0],
                  count: family.sessions.length,
                })),
              ]}
            />
          </div>

          <div className="space-y-6">
            {shown.map(family => (
              <section key={family.key} aria-label={family.title}>
                <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)]">{family.title}</h2>
                <p className="mt-1 text-[14px] leading-[1.55] text-[var(--oc-muted)]">{family.description}</p>
                <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
                  {family.sessions.map(session => (
                    <li key={session.name} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[15px] font-semibold text-[var(--oc-text)]">{session.name}</p>
                        {session.preferable && (
                          <PreferenceToggles name={session.name} value={preferences[session.name]} onChange={changePreference} />
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {session.phases.map(phase => (
                          <span key={phase} className="rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-medium text-[var(--oc-accent)]">
                            {phase}
                          </span>
                        ))}
                      </div>
                      {session.exercises && session.exercises.length > 0
                        ? <ExerciseList exercises={session.exercises} preferences={preferences} onChange={changePreference} />
                        : session.example && <SessionExample example={session.example} />}
                      {family.key === 'mobility' && <MobilityButton name={session.name} />}
                      {family.key === 'drills' && <DrillsButton routine={session.name} />}
                      {family.key === 'breathing' && <BreathingButton label={session.phases[0] === 'Repères' ? 'Voir les repères' : 'Faire cet exercice'} />}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  )
}

function ExerciseList({
  exercises,
  preferences,
  onChange,
}: {
  exercises: LibraryExercise[]
  preferences: SessionPreferences
  onChange: (name: string, next: SessionPreference | null) => void
}) {
  const [guide, setGuide] = useState<LibraryExercise | null>(null)

  return (
    <>
      <ul className="mt-2 space-y-1.5">
        {exercises.map(exercise => (
          <li key={exercise.label}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 flex-1 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">· {exercise.label}</p>
              <span className="inline-flex shrink-0 gap-1">
                {exercise.how && (
                  <button
                    type="button"
                    aria-label={`Comment faire : ${exercise.name || exercise.label}`}
                    title="Comment faire"
                    onClick={() => setGuide(exercise)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${guide?.label === exercise.label
                      ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                      : 'border-[var(--oc-border)] text-[var(--oc-muted)] hover:text-[var(--oc-accent)]'}`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                )}
                {exercise.name && (
                  <PreferenceToggles name={exercise.name} value={preferences[exercise.name]} onChange={onChange} />
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {guide && (
        <SidePanel open eyebrow="Comment faire" title={guide.name || guide.label} onClose={() => setGuide(null)}>
          <ExerciseGuide exercise={guide} />
        </SidePanel>
      )}
    </>
  )
}

/** Fiche d'un exercice : ce qu'il faut faire, ce qu'il faut éviter, avec son dessin. */
function ExerciseGuide({ exercise }: { exercise: LibraryExercise }) {
  return (
    <div className="space-y-4">
      <p className="text-[15px] font-semibold text-[var(--oc-text)]">{exercise.label}</p>
      <ExerciseDrawing name={exercise.name || exercise.label} className="mx-auto w-full max-w-[320px]" />
      <section aria-label="À faire" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <h3 className="text-[13px] font-bold uppercase tracking-wide text-[var(--oc-accent)]">À faire</h3>
        <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{exercise.how}</p>
      </section>
      {exercise.avoid && (
        <section aria-label="À éviter" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
          <h3 className="text-[13px] font-bold uppercase tracking-wide text-[var(--oc-warning)]">À éviter</h3>
          <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{capitalize(exercise.avoid)}</p>
        </section>
      )}
    </div>
  )
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text
}

function SessionExample({ example }: { example: string }) {
  // Renforcement : « Exercice 3 × 12; Autre 3 × 10 » → une ligne par exercice.
  const exercises = example.startsWith('Exemple') || example.startsWith('Circuit') ? [] : example.split('; ')
  if (exercises.length > 1) {
    return (
      <ul className="mt-2 space-y-0.5 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
        {exercises.map(exercise => <li key={exercise}>· {exercise}</li>)}
      </ul>
    )
  }
  return <p className="mt-2 text-[13px] leading-[1.5] text-[var(--oc-muted)]">{example}</p>
}

// Sigles des familles dans le choix.
const FAMILY_SHORT: Record<string, string> = {
  easy: 'EF',
  sv1: 'SV1',
  sv2: 'SV2',
  vo2max: 'VMA',
  uphill: 'D+',
  downhill: 'D−',
  long: 'SL',
  strength_legs: 'Renfo',
  strength_body: 'Tronc',
  mobility: 'Souple',
  drills: 'Gammes',
  breathing: 'Souffle',
}

function shortTitle(title: string): string {
  return title.split(' — ')[0].replace('Renforcement tronc, haut du corps, corps entier', 'Renfo tronc / haut / corps entier')
}
