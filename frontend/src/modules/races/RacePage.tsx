import {
  useState,
} from 'react'

import {
  PageHeader,
} from '../../design-system/components/PageHeader'

import {
  Plus,
} from 'lucide-react'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  RaceDetails,
} from './RaceDetails'

import {
  RaceForm,
} from './RaceForm'

import {
  useRaces,
} from './raceStore'

import {
  getNextPrimaryRace,
  getTrainingRacesBeforeNextPrimary,
} from './selectors'

import {
  PrimaryRaceHero,
} from './RacePage/PrimaryRaceHero'

import {
  RaceOverview,
  SectionHeader,
  NoPrimaryRace,
  EmptyState,
  LoadingState,
  ErrorState,
} from './RacePage/parts'

import {
  PreparationRace,
} from './RacePage/PreparationRace'

import {
  RaceResponsiveList,
} from './RacePage/RaceResponsiveList'


export function RacePage() {
  const {
    races,
    loading,
    error,
    refreshRaces,
  } = useRaces()

  const [
    selectedRaceId,
    setSelectedRaceId,
  ] = useState<string | null>(
    null,
  )

  const [
    isAddModalOpen,
    setIsAddModalOpen,
  ] = useState(false)


  const selectedRace =
    selectedRaceId
      ? races.find(
          race =>
            race.id
            === selectedRaceId,
        )
      : undefined


  const upcomingRaces =
    races
      .filter(
        race =>
          race.status === 'planned',
      )
      .sort(
        (first, second) =>
          new Date(
            first.date,
          ).getTime()
          - new Date(
              second.date,
            ).getTime(),
      )


  const pastRaces =
    races
      .filter(
        race =>
          race.status !== 'planned',
      )
      .sort(
        (first, second) =>
          new Date(
            second.date,
          ).getTime()
          - new Date(
              first.date,
            ).getTime(),
      )


  const nextPrimaryRace =
    getNextPrimaryRace(
      races,
    )

  const preparationRaces =
    getTrainingRacesBeforeNextPrimary(
      races,
    )


  const otherUpcomingRaces =
    upcomingRaces.filter(
      race =>
        race.id
        !== nextPrimaryRace?.id
        && !preparationRaces.some(
          preparation =>
            preparation.id
            === race.id,
        ),
    )


  const completedCount =
    pastRaces.filter(
      race =>
        race.status === 'completed',
    ).length


  return (
    <main
      className="
        oc-app-shell
        min-h-screen
      "
    >
      <div
        className="
          mx-auto
          max-w-[1180px]
          px-3
          py-4
          sm:px-5
          lg:py-5
        "
      >
        <PageHeader
          eyebrow="Objectifs"
          title="Courses"
          description="Organise tes courses et tes objectifs sportifs."
          actions={
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="
                inline-flex
                h-9
                items-center
                gap-2
                rounded-[9px]
                bg-emerald-600
                px-3
                text-[11px]
                font-semibold
                text-white
                shadow-sm
                transition-colors
                hover:bg-emerald-700
                focus-visible:outline
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-emerald-600
              "
            >
              <Plus className="h-4 w-4" />
              Ajouter une course
            </button>
          }
        />


        {loading && (
          <LoadingState />
        )}


        {!loading && error && (
          <ErrorState
            error={error}
            onRetry={() =>
              void refreshRaces()
            }
          />
        )}


        {!loading && !error && (
          <div className="space-y-4">

            {/* ==========================================
                PRIMARY RACE HERO
                ========================================== */}

            {nextPrimaryRace ? (
              <PrimaryRaceHero
                race={
                  nextPrimaryRace
                }
                preparationCount={
                  preparationRaces.length
                }
                onOpen={() =>
                  setSelectedRaceId(
                    nextPrimaryRace.id,
                  )
                }
              />
            ) : (
              <NoPrimaryRace
                onAdd={() =>
                  setIsAddModalOpen(
                    true,
                  )
                }
              />
            )}


            {/* ==========================================
                OVERVIEW
                ========================================== */}

            <RaceOverview
              upcomingCount={
                upcomingRaces.length
              }
              completedCount={
                completedCount
              }
              preparationCount={
                preparationRaces.length
              }
            />


            {/* ==========================================
                PREPARATION TIMELINE
                ========================================== */}

            {nextPrimaryRace
              && preparationRaces.length > 0
              && (
                <section
                  className="
                    overflow-hidden
                    rounded-[14px]
                    border
                    border-[var(--oc-border)]
                    bg-[var(--oc-surface)]
                    dark:border-[var(--oc-border)]
                    dark:bg-[var(--oc-surface)]
                  "
                >
                  <SectionHeader
                    eyebrow="Préparation"
                    title="Chemin vers l’objectif"
                  />

                  <div
                    className="
                      px-4
                      py-3
                      sm:px-5
                    "
                  >
                    {preparationRaces.map(
                      (
                        race,
                        index,
                      ) => (
                        <PreparationRace
                          key={
                            race.id
                          }
                          race={
                            race
                          }
                          first={
                            index === 0
                          }
                          onOpen={() =>
                            setSelectedRaceId(
                              race.id,
                            )
                          }
                        />
                      ),
                    )}

                    <PreparationRace
                      race={
                        nextPrimaryRace
                      }
                      primary
                      first={
                        preparationRaces
                          .length === 0
                      }
                      onOpen={() =>
                        setSelectedRaceId(
                          nextPrimaryRace.id,
                        )
                      }
                    />
                  </div>
                </section>
              )}


            {/* ==========================================
                OTHER UPCOMING
                ========================================== */}

            {otherUpcomingRaces.length > 0 && (
              <section
                className="
                  overflow-hidden
                  rounded-[14px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface)]
                  dark:border-[var(--oc-border)]
                  dark:bg-[var(--oc-surface)]
                "
              >
                <SectionHeader
                  eyebrow="À venir"
                  title="Autres courses"
                />

                <RaceResponsiveList
                  races={
                    otherUpcomingRaces
                  }
                  onOpen={
                    setSelectedRaceId
                  }
                />
              </section>
            )}


            {/* ==========================================
                HISTORY
                ========================================== */}

            <section
              className="
                overflow-hidden
                rounded-[14px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-surface)]
                dark:border-[var(--oc-border)]
                dark:bg-[var(--oc-surface)]
              "
            >
              <SectionHeader
                eyebrow="Historique"
                title="Courses passées"
                trailing={
                  <span
                    className="
                      text-[9px]
                      font-semibold
                      text-[var(--oc-muted-soft)]
                    "
                  >
                    {
                      pastRaces.length
                    } course{
                      pastRaces.length > 1
                        ? 's'
                        : ''
                    }
                  </span>
                }
              />

              {pastRaces.length > 0 ? (
                <RaceResponsiveList
                  races={
                    pastRaces
                  }
                  onOpen={
                    setSelectedRaceId
                  }
                  history
                />
              ) : (
                <EmptyState
                  title="Aucune course terminée"
                  description="
                    Tes résultats apparaîtront
                    ici après tes courses.
                  "
                />
              )}
            </section>
          </div>
        )}
      </div>


      <RaceForm
        open={
          isAddModalOpen
        }
        onClose={() =>
          setIsAddModalOpen(
            false,
          )
        }
      />


      {selectedRace && (
        <SidePanel
          eyebrow="Course"
          title={
            selectedRace.name
          }
          open
          onClose={() =>
            setSelectedRaceId(
              null,
            )
          }
        >
          <RaceDetails
            race={
              selectedRace
            }
            onClose={() =>
              setSelectedRaceId(
                null,
              )
            }
          />
        </SidePanel>
      )}
    </main>
  )
}


/* ============================================================
   PRIMARY HERO
   ============================================================ */
