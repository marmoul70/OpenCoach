/**
 * Onglet Courses : la prochaine course en grand, la saison jusqu'à l'objectif
 * principal, les courses suivantes et l'historique. Une course s'ouvre sur sa
 * propre page (/races/<id>).
 */

import {
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import {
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

import { RaceHero } from './RaceHero'
import { segmentClass, segmentRailFill } from '../../components/ui/segmented'

import { PastRaceRow, UpcomingRaceRow } from './RacePage/RaceCards'

import { SeasonCard } from './RacePage/SeasonCard'

import { buildSeason } from './season'

import {
  useRaces,
} from './raceStore'

import {
  getUpcomingRaces,
} from './selectors'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonList, SkeletonTiles } from '../../components/feedback/Skeletons'


const SHELL = `
  mx-auto w-full max-w-[1180px]
  px-4 pb-28 pt-4
  sm:px-6
  lg:px-10 lg:pb-16 lg:pt-8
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

  const upcomingRaces = getUpcomingRaces(races)
  const [nextRace, ...laterRaces] = upcomingRaces
  // « À venir » ou « Passées » : une seule liste à la fois, la page reste courte sur téléphone.
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming')
  const season = buildSeason(upcomingRaces)
  const hasGoal = upcomingRaces.some(race => race.priority === 'primary')

  // Une course passée sans résultat rejoint l'historique, « À compléter ».
  const pastRaces = races
    .filter((race) => !upcomingRaces.includes(race))
    .sort(byDate(-1))

  if (selectedRaceId) {
    return (
      <main className={SHELL}>
        {loading && (
          <SkeletonBlocks label="Chargement de la course">
            <SkeletonHero block="h-24" />
            <SkeletonTiles count={6} className="grid-cols-2 lg:grid-cols-3" />
          </SkeletonBlocks>
        )}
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
      <header className="mb-4 flex items-center justify-between gap-4 lg:mb-6">
        <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
          Courses
        </h1>
        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          aria-label="Ajouter une course"
          className="oc-tap inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-2.5 pr-3.5 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)]"
        >
          <Plus className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
          Ajouter
        </button>
      </header>

      {loading && (
        <SkeletonBlocks label="Chargement des courses">
          <SkeletonHero block="h-24" />
          <SkeletonCard lines={2} />
          <SkeletonList rows={3} />
        </SkeletonBlocks>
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
        <div className="space-y-6 lg:space-y-8">
          <div role="group" aria-label="Quelles courses" {...segmentRailFill(2, true)}>
            {([['upcoming', 'À venir', upcomingRaces.length], ['past', 'Passées', pastRaces.length]] as const).map(([key, label, count]) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={segmentClass(view === key, 'sm:px-5', true)}>
                {label}{count > 0 && <span className="ml-1.5 tabular-nums text-[var(--oc-muted)]">{count}</span>}
              </button>
            ))}
          </div>

          {view === 'upcoming' && <>
          <div className="space-y-3 lg:space-y-5">
            {nextRace
              ? <RaceHero race={nextRace} heading="h2" onOpen={() => setSelectedRaceId(nextRace.id)} />
              : (
                  <section className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center">
                    <Flag className="mx-auto h-7 w-7 text-[var(--oc-accent)]" aria-hidden="true" />
                    <p className="mt-3 text-[17px] font-bold text-[var(--oc-text)]">
                      Aucune course à venir
                    </p>
                    <p className="mt-1 text-[14px] text-[var(--oc-muted)]">
                      Ajoute la course qui compte le plus : le coach construit ta préparation autour d’elle.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsAddModalOpen(true)}
                      className="mt-4 min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)]"
                    >
                      Ajouter un objectif
                    </button>
                  </section>
                )}
            {nextRace && !hasGoal && (
              <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
                Aucun objectif principal : ouvre la course qui compte le plus, puis Options, « Modifier », pour lui donner ce rôle.
              </p>
            )}
            {season && <SeasonCard season={season} />}
          </div>

          {laterRaces.length > 0 && (
            <RaceSection title="Ensuite">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {laterRaces.map((race) => (
                  <UpcomingRaceRow key={race.id} race={race} onOpen={() => setSelectedRaceId(race.id)} />
                ))}
              </div>
            </RaceSection>
          )}

          </>}

          {view === 'past' && <RaceSection title="Courses passées">
            {pastRaces.length > 0
              ? (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {pastRaces.map((race) => (
                      <PastRaceRow key={race.id} race={race} onOpen={() => setSelectedRaceId(race.id)} />
                    ))}
                  </div>
                )
              : (
                  <p className="px-1 text-[14px] text-[var(--oc-muted)]">
                    Tes résultats apparaîtront ici après tes courses.
                  </p>
                )}
          </RaceSection>}
        </div>
      )}

      <RaceForm
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />

    </main>
  )
}


function RaceSection({ title, children }: { title: string, children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2.5 px-1 text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{title}</h2>
      {children}
    </section>
  )
}
