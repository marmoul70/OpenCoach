import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
/**
 * Onglet Courses (OpenCoach Allure, lot 5) : l'objectif principal avec son
 * compte à rebours, le chemin de préparation, les autres courses à venir
 * et l'historique. Une course s'ouvre sur sa propre page (/races/<id>).
 */

import {
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import {
  ArrowLeft,
  Flag,
  Plus,
} from 'lucide-react'

import { parseRacePath, racePath } from './raceRoute'

import {
  RaceDetails,
} from './RaceDetails'

import {
  RaceForm,
} from './RaceForm'

import {
  RaceCard,
  RaceHero,
  RaceTimeline,
} from './RacePage/RaceCards'

import {
  useRaces,
} from './raceStore'

import {
  getNextPrimaryRace,
  getTrainingRacesBeforeNextPrimary,
} from './selectors'


const SHELL = `
  mx-auto w-full max-w-[1180px]
  px-4 pb-28 pt-6
  sm:px-6
  lg:px-10 lg:pb-16 lg:pt-10
`


function byDate(
  direction: 1 | -1,
) {
  return (first: { date: string }, second: { date: string }) =>
    direction * first.date.localeCompare(second.date)
}


export function RacePage() {
  const {
    races,
    loading,
    error,
    refreshRaces,
  } = useRaces()

  // Une adresse par course : le geste retour revient à la liste.
  const [
    selectedRaceId,
    setSelectedRace,
  ] = useState<string | null>(() => parseRacePath(window.location.pathname))

  useEffect(() => {
    const onPopState = () => setSelectedRace(parseRacePath(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function setSelectedRaceId(raceId: string | null) {
    const path = racePath(raceId)
    if (window.location.pathname !== path) window.history.pushState(null, '', path)
    setSelectedRace(raceId)
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }

  const [
    isAddModalOpen,
    setIsAddModalOpen,
  ] = useState(false)

  const selectedRace = selectedRaceId
    ? races.find((race) => race.id === selectedRaceId)
    : undefined

  const upcomingRaces = races
    .filter((race) => race.status === 'planned')
    .sort(byDate(1))

  const pastRaces = races
    .filter((race) => race.status !== 'planned')
    .sort(byDate(-1))

  const nextPrimaryRace = getNextPrimaryRace(races)
  const preparationRaces = getTrainingRacesBeforeNextPrimary(races)

  const otherUpcomingRaces = upcomingRaces.filter(
    (race) =>
      race.id !== nextPrimaryRace?.id
      && !preparationRaces.some((preparation) => preparation.id === race.id),
  )

  if (selectedRaceId) {
    return (
      <main className={SHELL}>
        <button
          type="button"
          onClick={() => setSelectedRaceId(null)}
          className="mb-4 inline-flex h-10 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-[var(--oc-text-secondary)] transition hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Courses
        </button>
        {loading && <LoadingBar />}
        {!loading && selectedRace && (
          <RaceDetails
            key={selectedRace.id}
            race={selectedRace}
            onClose={() => setSelectedRaceId(null)}
          />
        )}
        {!loading && !selectedRace && (
          <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">
            {error ?? 'Cette course est introuvable.'}
          </p>
        )}
      </main>
    )
  }

  return (
    <main className={SHELL}>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
        <div>
          <p className="text-[15px] font-medium text-[var(--oc-muted)]">
            Tes objectifs
          </p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
            Courses
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--oc-accent)] px-5 text-[15px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className="sm:hidden">Ajouter</span>
          <span className="hidden sm:inline">Ajouter une course</span>
        </button>
      </header>

      {loading && (
        <div className="flex min-h-[240px] items-center justify-center" aria-label="Chargement des courses">
          <LoadingBar />
        </div>
      )}

      {!loading && error && (
        <div className="rounded-[14px] border border-[var(--oc-danger)]/30 bg-[var(--oc-danger-soft)] p-4 text-[14px] text-[var(--oc-danger)]">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void refreshRaces()}
            className="mt-2 font-semibold underline"
          >
            Réessayer
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-8">
          {nextPrimaryRace
            ? (
                <RaceHero
                  race={nextPrimaryRace}
                  preparationCount={preparationRaces.length}
                  onOpen={() => setSelectedRaceId(nextPrimaryRace.id)}
                />
              )
            : (
                <section className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-10 text-center">
                  <Flag className="mx-auto h-7 w-7 text-[var(--oc-accent)]" aria-hidden="true" />
                  <p className="mt-3 text-[17px] font-bold text-[var(--oc-text)]">
                    Aucun objectif principal
                  </p>
                  <p className="mt-1 text-[14px] text-[var(--oc-muted)]">
                    Ajoute la course qui compte le plus : le coach construit ta préparation autour d'elle.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(true)}
                    className="mt-4 rounded-full bg-[var(--oc-accent)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
                  >
                    Ajouter un objectif
                  </button>
                </section>
              )}

          {nextPrimaryRace && preparationRaces.length > 0 && (
            <RaceSection title="Chemin vers l'objectif">
              <RaceTimeline
                races={preparationRaces}
                goal={nextPrimaryRace}
                onOpen={setSelectedRaceId}
              />
            </RaceSection>
          )}

          {otherUpcomingRaces.length > 0 && (
            <RaceSection title="Autres courses à venir">
              <div className="grid gap-3 lg:grid-cols-2">
                {otherUpcomingRaces.map((race) => (
                  <RaceCard key={race.id} race={race} onOpen={() => setSelectedRaceId(race.id)} />
                ))}
              </div>
            </RaceSection>
          )}

          <RaceSection
            title="Courses passées"
            trailing={`${pastRaces.length} course${pastRaces.length > 1 ? 's' : ''}`}
          >
            {pastRaces.length > 0
              ? (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {pastRaces.map((race) => (
                      <RaceCard key={race.id} race={race} onOpen={() => setSelectedRaceId(race.id)} />
                    ))}
                  </div>
                )
              : (
                  <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">
                    Tes résultats apparaîtront ici après tes courses.
                  </p>
                )}
          </RaceSection>
        </div>
      )}

      <RaceForm
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />

    </main>
  )
}


function RaceSection({
  title,
  trailing,
  children,
}: {
  title: string
  trailing?: string
  children: ReactNode
}) {
  return (
    <section aria-label={title}>
      <header className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
          {title}
        </h2>
        {trailing && (
          <span className="text-[13px] font-medium text-[var(--oc-muted)]">
            {trailing}
          </span>
        )}
      </header>
      {children}
    </section>
  )
}
