/**
 * Bibliothèque de séances : tout ce dont le coach dispose, une famille à la fois
 * (endurance, seuils, VMA, côtes, descentes, sorties longues, renforcement,
 * souplesse, gammes, respiration). Le contenu vient du moteur : toujours à jour.
 * Une séance touchée s'ouvre dans un panneau.
 */

import { ChevronDown, ChevronRight, Dumbbell, Eye, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { PagePanel } from '../../components/ui/DetailPanel'
import { ExercisePeekButton } from './exercises/ExercisePeek'
import { fetchExerciseCatalog, type CatalogExercise, type ExerciseCatalog } from './exercises/exerciseCatalogApi'
import { filterExercises } from './exercises/exerciseFilters'
import { useIsDesktop } from '../../core/layout/useIsDesktop'
import { PageHeader } from '../../design-system/components/PageHeader'
import { ExerciseDrawing } from '../exercises/ExerciseDrawing'
import { MobilityButton } from '../mobility/MobilityButton'
import { BreathingButton, DrillsButton, GymButton, HiitButton, ProprioceptionButton } from '../routines/RoutineButtons'
import {
  fetchSessionLibrary,
  fetchSessionPreferences,
  saveSessionPreference,
  type LibraryExercise,
  type LibraryFamily,
  type LibrarySession,
  type SessionPreference,
  type SessionPreferences,
} from './libraryApi'
import { familyShort, familyTitle, searchLibrary } from './libraryText'
import { PreferenceToggles } from './PreferenceToggles'
import { SessionSketch } from './SessionSketch'
import { shortExample } from './sessionSketch'
import { ScheduleTestButton } from './ScheduleTestButton'
import { ExerciseCatalogView } from './exercises/ExerciseCatalogView'
import { SkeletonBlocks, SkeletonHero, SkeletonList, SkeletonTiles } from '../../components/feedback/Skeletons'
import { ErrorText } from '../../components/ui/ErrorText'
import { SEGMENT_RAIL, segmentClass } from '../../components/ui/segmented'
import { useRemembered } from '../../core/cache/remembered'


type Opened = { family: LibraryFamily, session: LibrarySession }
type View = 'sessions' | 'exercises'

export function LibraryPage() {
  const desktop = useIsDesktop()
  const [families, setFamilies] = useRemembered<LibraryFamily[] | null>('library', null)
  const [error, setError] = useState<string | null>(null)
  // Lien de la recherche : /library?family=…&session=…
  const [selected, setSelected] = useState<string | null>(() => new URLSearchParams(window.location.search).get('family'))
  const [query, setQuery] = useState('')
  const [preferences, setPreferences] = useState<SessionPreferences>({})
  const [opened, setOpened] = useState<Opened | null>(null)
  // Lien direct vers le catalogue d'exercices : /library?view=exercises
  const [view, setView] = useState<View>(() => new URLSearchParams(window.location.search).get('view') === 'exercises' ? 'exercises' : 'sessions')

  useEffect(() => {
    let active = true
    fetchSessionLibrary()
      .then(result => {
        if (!active) return
        setFamilies(result)
        const params = new URLSearchParams(window.location.search)
        const family = result.find(item => item.key === params.get('family'))
        const session = family?.sessions.find(item => item.name === params.get('session'))
        if (family && session) setOpened({ family, session })
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    fetchSessionPreferences()
      .then(result => { if (active) setPreferences(result) })
      .catch(() => { /* préférences indisponibles : la page reste consultable */ })
    return () => { active = false }
  }, [setFamilies])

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

  const list = useMemo(() => families ?? [], [families])
  const total = useMemo(() => list.reduce((sum, family) => sum + family.sessions.length, 0), [list])
  const favorites = Object.values(preferences).filter(value => value === 'favorite').length
  const avoided = Object.values(preferences).filter(value => value === 'avoid').length
  const current = list.find(family => family.key === selected) ?? list[0]
  const results = query.trim() ? searchLibrary(list, query) : null
  const exerciseMatches = useExerciseMatches(query)

  const hero = (
    <section aria-label="La bibliothèque" className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6">
      <NightWatermark motif="shelves" />
      <p className="text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
        {total}<span className="ml-2 text-[15px] font-semibold tracking-normal text-[var(--oc-night-text-3)]">séances · {list.length} familles</span>
      </p>
      <p className="mt-2 text-[14px] leading-snug text-[var(--oc-night-text-3)]">
        {favorites} {favorites > 1 ? 'favorites' : 'favorite'} · {avoided} à éviter. Le coach choisit selon ta phase, ta prochaine course et le temps disponible.
      </p>
    </section>
  )

  const tiles = (
    <>
    {/* Téléphone : une liste déroulante native ; PC : les tuiles. */}
    <label className="relative block lg:hidden">
      <span className="sr-only">Famille de séances</span>
      <select
        value={results ? '' : current?.key ?? ''}
        onChange={event => { setSelected(event.target.value); setQuery('') }}
        className="h-12 w-full appearance-none rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-3 pr-10 text-[16px] font-semibold text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none"
      >
        {results && <option value="" disabled>Résultats de la recherche</option>}
        {list.map(family => (
          <option key={family.key} value={family.key}>{familyShort(family)} · {familyTitle(family)} ({family.sessions.length})</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
    </label>
    <div role="group" aria-label="Familles de séances" className="hidden grid-cols-2 gap-2 lg:grid">
      {list.map(family => {
        const active = !results && family.key === current?.key
        return (
          <button
            key={family.key}
            type="button"
            aria-pressed={active}
            onClick={() => { setSelected(family.key); setQuery('') }}
            className={`min-w-0 rounded-[14px] border bg-[var(--oc-surface)] p-2.5 text-left transition ${active ? 'border-[var(--oc-accent)] ring-1 ring-inset ring-[var(--oc-accent)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}
          >
            <span className="inline-flex h-[26px] min-w-[38px] items-center justify-center rounded-[8px] bg-[var(--oc-accent-soft)] px-1.5 text-[13px] font-extrabold text-[var(--oc-accent)]">{familyShort(family)}</span>
            <span className="mt-1.5 line-clamp-2 text-[14px] font-bold leading-tight text-[var(--oc-text)]">{familyTitle(family)}</span>
            <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{family.sessions.length}</span>
          </button>
        )
      })}
    </div>
    </>
  )

  const switcher = (
    <div role="tablist" aria-label="Que veux-tu voir ?" className={`grid grid-cols-2 gap-1 ${SEGMENT_RAIL}`}>
      {([['sessions', 'Séances'], ['exercises', 'Exercices']] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={view === key}
          onClick={() => setView(key)}
          className={segmentClass(view === key, 'w-full')}
        >
          {label}
        </button>
      ))}
    </div>
  )

  const search = (
    <label className="flex h-12 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 focus-within:border-[var(--oc-accent)]">
      <Search className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder="Chercher une séance, un exercice"
        aria-label="Chercher une séance ou un exercice"
        className="min-w-0 flex-1 bg-transparent text-[16px] text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)] lg:text-[15px]"
      />
    </label>
  )

  const rows = (family: LibraryFamily, sessions: LibrarySession[]) => (
    <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
      {sessions.map(session => (
        <li key={session.name} className="flex items-center gap-2 border-t border-[var(--oc-border)] pr-3 first:border-t-0">
          <button type="button" aria-haspopup="dialog" onClick={() => setOpened({ family, session })} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 text-left transition hover:opacity-80">
            <SessionSketch family={family.key} example={session.example} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-[var(--oc-text)]">{session.name}</span>
              {session.example && <span className="mt-0.5 block truncate text-[13px] text-[var(--oc-muted)]">{shortExample(session.example)}</span>}
            </span>
            {desktop && session.phases[0] && <span className="shrink-0 rounded-full bg-[var(--oc-surface-muted)] px-2 py-0.5 text-[13px] font-medium text-[var(--oc-text-secondary)]">{session.phases[0]}</span>}
          </button>
          {session.preferable && <PreferenceToggles name={session.name} value={preferences[session.name]} onChange={changePreference} />}
        </li>
      ))}
    </ul>
  )

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="oc-page-shell">
        <PageHeader eyebrow="Coach" title="Bibliothèque" />

        {error && <ErrorText className="mb-3">{error}</ErrorText>}
        {!families && !error && (
          <SkeletonBlocks label="Chargement de la bibliothèque">
            <SkeletonHero block="" />
            <SkeletonTiles count={8} className="grid-cols-2 sm:grid-cols-4" tile="h-20" />
            <SkeletonList rows={4} />
          </SkeletonBlocks>
        )}

        {families && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start lg:gap-5">
            <div className="contents lg:block lg:min-w-0 lg:space-y-5">
              <div className="order-2 space-y-3">{switcher}<StrengthPageLink /></div>
              {view === 'exercises' ? (
                <div className="order-3 min-w-0"><ExerciseCatalogView preferences={preferences} onPreference={changePreference} /></div>
              ) : (<>
              <div className="order-3">{search}</div>
              <div className="order-5 min-w-0 space-y-3 lg:mt-5 lg:space-y-5">
                {exerciseMatches.length > 0 && (
                  <ExerciseMatches matches={exerciseMatches} onSeeAll={() => setView('exercises')} />
                )}
                {results ? (
                  results.length === 0
                    ? exerciseMatches.length > 0 ? null : <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">Rien ne correspond à « {query.trim()} ».</p>
                    : results.map(({ family, sessions }) => (
                      <section key={family.key} aria-label={familyTitle(family)}>
                        <h2 className="mb-1.5 px-1 text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">{familyTitle(family)} · {sessions.length}</h2>
                        {rows(family, sessions)}
                      </section>
                    ))
                ) : current && (
                  <section aria-label={familyTitle(current)}>
                    <h2 className="px-1 text-[17px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)]">{current.title}</h2>
                    <p className="mb-2.5 mt-0.5 px-1 text-[14px] leading-snug text-[var(--oc-muted)]">{current.description}</p>
                    {rows(current, current.sessions)}
                  </section>
                )}
              </div>
              </>)}
            </div>
            <aside className="contents lg:sticky lg:top-5 lg:block lg:space-y-3">
              <div className="order-1">{hero}</div>
              {view === 'sessions' && <div className="order-4">{tiles}</div>}
            </aside>
          </div>
        )}
      </div>

      {opened && (
        <PagePanel eyebrow={familyTitle(opened.family)} title={opened.session.name} onClose={() => setOpened(null)}>
          <SessionDetail family={opened.family} session={opened.session} preferences={preferences} onChange={changePreference} />
        </PagePanel>
      )}
    </main>
  )
}


function SessionDetail({ family, session, preferences, onChange }: {
  family: LibraryFamily
  session: LibrarySession
  preferences: SessionPreferences
  onChange: (name: string, next: SessionPreference | null) => void
}) {
  const hero = !session.exercises?.length && Boolean(session.example)
  const block = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'
  const steps = Boolean(session.warmup?.length || session.cooldown?.length)
  return (
    <div className="space-y-3">
      {hero
        ? (
            <section aria-label="Le cœur de la séance" className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5">
              <NightWatermark motif="trace" />
              <p className="text-[13px] text-white/70">Le cœur de la séance</p>
              <p className="mt-2 text-[22px] font-extrabold leading-[1.2] tracking-[-0.02em]">{session.example}</p>
              {session.effort && <p className="mt-3 text-[14px] leading-[1.5] text-white/80">{session.effort}</p>}
              {session.phases.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {session.phases.map(phase => (
                    <span key={phase} className="rounded-full bg-white/10 px-2.5 py-0.5 text-[13px] font-medium text-white/85">{phase}</span>
                  ))}
                </div>
              )}
            </section>
          )
        : session.phases.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {session.phases.map(phase => (
              <span key={phase} className="rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-medium text-[var(--oc-accent)]">{phase}</span>
            ))}
          </div>
        )}
      {session.start_note && <p className={`${block} text-[14px] leading-snug text-[var(--oc-text-secondary)]`}>{session.start_note}</p>}
      {(steps || !hero) && (
        <section aria-label="Le déroulé" className={`${block} space-y-4`}>
          <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">Le déroulé</h3>
          {session.warmup && session.warmup.length > 0 && <StepBlock title="Échauffement" lines={session.warmup} />}
          {(steps || !hero) && (
            <section>
              {steps && <h4 className="text-[15px] font-bold text-[var(--oc-text)]">La séance</h4>}
              <div className={steps ? 'mt-1.5' : ''}>
                {session.exercises && session.exercises.length > 0
                  ? <ExerciseList exercises={session.exercises} preferences={preferences} onChange={onChange} />
                  : session.example && <p className="text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">{session.example}</p>}
              </div>
              {!hero && session.effort && <p className="mt-2 text-[15px] leading-[1.55] text-[var(--oc-accent)]">{session.effort}</p>}
            </section>
          )}
          {session.cooldown && session.cooldown.length > 0 && <StepBlock title="Retour au calme" lines={session.cooldown} />}
        </section>
      )}
      {family.key === 'mobility' && <MobilityButton name={session.name} />}
      {family.key === 'drills' && <DrillsButton routine={session.name} />}
      {family.key === 'proprioception' && <ProprioceptionButton routine={session.name} />}
      {family.key === 'gym' && <GymButton session={session.name} />}
      {family.key === 'hiit' && <HiitButton session={session.name} />}
      {session.field_test && <ScheduleTestButton test={session.field_test} />}
      {family.key === 'breathing' && <BreathingButton label={session.phases[0] === 'Repères' ? 'Voir les repères' : 'Faire cet exercice'} />}
      {session.preferable && (
        <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--oc-surface-muted)] p-3">
          <p className="text-[14px] leading-snug text-[var(--oc-text-secondary)]">♥ : le coach la proposera plus souvent. ⊘ : il ne la proposera plus.</p>
          <PreferenceToggles name={session.name} value={preferences[session.name]} onChange={onChange} />
        </div>
      )}
      <p className="text-[14px] leading-snug text-[var(--oc-muted)]">{family.description}</p>
    </div>
  )
}


/** Échauffement ou retour au calme : une ligne par étape, dans l'ordre. */
function StepBlock({ title, lines }: { title: string, lines: string[] }) {
  return (
    <section>
      <h4 className="text-[15px] font-bold text-[var(--oc-text)]">{title}</h4>
      <ol className="mt-1.5 space-y-1.5">
        {lines.map((line, index) => (
          <li key={line} className="flex gap-2.5 text-[15px] leading-[1.5] text-[var(--oc-text-secondary)]">
            <span aria-hidden="true" className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]">{index + 1}</span>
            <span className="min-w-0">{line}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}


function ExerciseList({ exercises, preferences, onChange }: {
  exercises: LibraryExercise[]
  preferences: SessionPreferences
  onChange: (name: string, next: SessionPreference | null) => void
}) {
  const [guide, setGuide] = useState<LibraryExercise | null>(null)
  return (
    <>
      <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)]">
        {exercises.map(exercise => (
          <li key={exercise.label} className="flex items-center gap-2 border-t border-[var(--oc-border)] pr-2 first:border-t-0">
            <span className="min-w-0 flex-1 py-2.5 pl-3 text-[14px] leading-snug text-[var(--oc-text)]">{exercise.label}</span>
            <span className="inline-flex shrink-0 gap-1">
              {exercise.how && (
                <button
                  type="button"
                  aria-label={`Comment faire : ${exercise.name || exercise.label}`}
                  aria-haspopup="dialog"
                  title="Voir comment le faire"
                  onClick={() => setGuide(exercise)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-muted)] transition hover:text-[var(--oc-accent)]"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              {exercise.name && <PreferenceToggles name={exercise.name} value={preferences[exercise.name]} onChange={onChange} />}
            </span>
          </li>
        ))}
      </ul>
      {guide && (
        <PagePanel eyebrow="Comment faire" title={guide.name || guide.label} onClose={() => setGuide(null)}>
          <ExerciseGuide exercise={guide} />
        </PagePanel>
      )}
    </>
  )
}


/** Fiche d'un exercice : ce qu'il faut faire, ce qu'il faut éviter, avec son dessin. */
function ExerciseGuide({ exercise }: { exercise: LibraryExercise }) {
  const avoid = exercise.avoid ? exercise.avoid.charAt(0).toUpperCase() + exercise.avoid.slice(1) : ''
  return (
    <div className="space-y-4">
      <p className="text-[15px] font-semibold text-[var(--oc-text)]">{exercise.label}</p>
      <ExerciseDrawing name={exercise.name || exercise.label} className="mx-auto w-full max-w-[320px]" />
      <section aria-label="À faire" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
        <h3 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-accent)]">À faire</h3>
        <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{exercise.how}</p>
      </section>
      {avoid && (
        <section aria-label="À éviter" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
          <h3 className="text-[13px] font-semibold first-letter:uppercase text-[var(--oc-warning)]">À éviter</h3>
          <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{avoid}</p>
        </section>
      )}
    </div>
  )
}


/** Créer et garder ses séances de renfo se fait sur la page Renfo : un seul endroit. */
function StrengthPageLink() {
  return (
    <a
      href="/strength"
      onClick={event => {
        event.preventDefault()
        window.history.pushState({}, '', '/strength')
        window.dispatchEvent(new PopStateEvent('popstate'))
      }}
      className="flex items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 transition-colors hover:bg-[var(--oc-surface-hover)]"
    >
      <Dumbbell className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-[var(--oc-text)]">Créer ou retrouver tes séances de renfo</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">Sur la page Renfo : création, « Mes séances » et historique.</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
    </a>
  )
}


/** Exercices du catalogue qui répondent à la recherche (« traction », « pull-up »…), chargés au premier mot tapé. */
function useExerciseMatches(query: string): CatalogExercise[] {
  const [catalog, setCatalog] = useState<ExerciseCatalog | null>(null)
  const wanted = query.trim().length >= 2
  useEffect(() => {
    if (!wanted || catalog) return
    let active = true
    fetchExerciseCatalog().then(value => { if (active) setCatalog(value) }).catch(() => {})
    return () => { active = false }
  }, [wanted, catalog])
  return useMemo(() => {
    if (!wanted || !catalog) return []
    return filterExercises(catalog.exercises, { query, muscle: '', equipment: '', level: 0 }, [], catalog.labels.muscles).slice(0, 6)
  }, [wanted, catalog, query])
}

function ExerciseMatches({ matches, onSeeAll }: { matches: CatalogExercise[], onSeeAll: () => void }) {
  return (
    <section aria-label="Exercices">
      <h2 className="mb-1.5 px-1 text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Exercices · {matches.length}</h2>
      <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
        {matches.map(exercise => (
          <li key={exercise.name} className="flex min-h-[48px] items-center gap-2 border-t border-[var(--oc-border)] px-3 first:border-t-0">
            <ExercisePeekButton name={exercise.name} inline />
          </li>
        ))}
      </ul>
      <button type="button" onClick={onSeeAll} className="oc-tap mt-2 px-1 text-[14px] font-semibold text-[var(--oc-accent)]">Voir dans l’onglet Exercices</button>
    </section>
  )
}
