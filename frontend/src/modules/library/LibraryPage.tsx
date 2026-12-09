/**
 * Bibliothèque de séances : tout ce dont le coach dispose, par famille
 * (seuil 1 et 2, VMA, côtes, descentes, sorties longues, renforcement).
 * Le contenu vient du moteur : il est toujours à jour.
 */

import { useEffect, useMemo, useState } from 'react'

import { fetchSessionLibrary, type LibraryExercise, type LibraryFamily } from './libraryApi'

const SHELL = 'mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10'

export function LibraryPage() {
  const [families, setFamilies] = useState<LibraryFamily[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string>('all')

  useEffect(() => {
    let active = true
    fetchSessionLibrary()
      .then(result => { if (active) setFamilies(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    return () => { active = false }
  }, [])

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
            ta prochaine course et le temps disponible.
          </p>
        )}
      </header>

      {error && <p className="text-[14px] text-[var(--oc-danger)]">{error}</p>}
      {!families && !error && <p className="text-[14px] text-[var(--oc-muted)]">Chargement…</p>}

      {families && (
        <>
          <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Familles de séances">
            {[{ key: 'all', title: 'Tout' }, ...families].map(family => (
              <button
                key={family.key}
                type="button"
                role="tab"
                aria-selected={selected === family.key}
                onClick={() => setSelected(family.key)}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-[14px] font-semibold transition-colors ${
                  selected === family.key
                    ? 'border-[var(--oc-accent)] bg-[var(--oc-accent)] text-white'
                    : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-hover)]'
                }`}
              >
                {shortTitle(family.title)}
              </button>
            ))}
          </div>

          <div className="space-y-6">
            {shown.map(family => (
              <section key={family.key} aria-label={family.title}>
                <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)]">{family.title}</h2>
                <p className="mt-1 text-[14px] leading-[1.55] text-[var(--oc-muted)]">{family.description}</p>
                <ul className="mt-3 grid gap-2.5 md:grid-cols-2">
                  {family.sessions.map(session => (
                    <li key={session.name} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3.5">
                      <p className="text-[15px] font-semibold text-[var(--oc-text)]">{session.name}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {session.phases.map(phase => (
                          <span key={phase} className="rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-medium text-[var(--oc-accent)]">
                            {phase}
                          </span>
                        ))}
                      </div>
                      {session.exercises && session.exercises.length > 0
                        ? <ExerciseList exercises={session.exercises} />
                        : session.example && <SessionExample example={session.example} />}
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

function ExerciseList({ exercises }: { exercises: LibraryExercise[] }) {
  return (
    <ul className="mt-2 space-y-1.5">
      {exercises.map(exercise => (
        <li key={exercise.label}>
          {exercise.how ? (
            <details className="group">
              <summary className="cursor-pointer list-none text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
                · {exercise.label}
                <span className="ml-1 text-[var(--oc-accent)] group-open:hidden">· comment faire</span>
              </summary>
              <p className="mt-1 pl-3 text-[13px] leading-[1.5] text-[var(--oc-muted)]">
                {exercise.how}
                <span className="block text-[var(--oc-warning)]">À éviter : {exercise.avoid}</span>
              </p>
            </details>
          ) : (
            <p className="text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">· {exercise.label}</p>
          )}
        </li>
      ))}
    </ul>
  )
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

function shortTitle(title: string): string {
  return title.split(' — ')[0].replace('Renforcement tronc, haut du corps, corps entier', 'Renfo tronc / haut / corps entier')
}
