import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  PageHeader,
} from '../../design-system/components/PageHeader'

import {
  ArrowDownUp,
  FilterX,
  Search,
} from 'lucide-react'

import {
  fetchActivities,
  type ActivitySummary,
} from '../../core/activities'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  fetchTrainingSessions,
  validateTrainingSession,
} from '../../core/training/api'

import {
  TrainingDetails,
} from '../training/TrainingDetails'

import type {
  TrainingSession,
} from '../training/types'

import {
  ActivityDetailPanel,
} from './ActivityDetailPanel'

import {
  type PeriodFilter,
  type SortOption,
  formatIsoDate,
  getPeriodCutoff,
  compareActivities,
  formatSortLabel,
  formatSportType,
} from './ActivityPage/utils'

import {
  ActivitySummaryCard,
} from './ActivityPage/ActivitySummaryCard'

import {
  ActivityTableHeader,
  EmptyActivityState,
} from './ActivityPage/parts'

import {
  ActivityDesktopRow,
} from './ActivityPage/ActivityDesktopRow'

import {
  ActivityMobileCard,
} from './ActivityPage/ActivityMobileCard'


export function ActivityPage() {
  const [
    activities,
    setActivities,
  ] = useState<ActivitySummary[]>([])

  const [
    loading,
    setLoading,
  ] = useState(true)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  const [
    search,
    setSearch,
  ] = useState('')

  const [
    period,
    setPeriod,
  ] = useState<PeriodFilter>(
    '30d',
  )

  const [
    sport,
    setSport,
  ] = useState('all')

  const [
    sort,
    setSort,
  ] = useState<SortOption>(
    'recent',
  )



  const [
    trainingSessions,
    setTrainingSessions,
  ] = useState<TrainingSession[]>(
    [],
  )

  const [
    selectedSessionId,
    setSelectedSessionId,
  ] = useState<string | null>(
    null,
  )

  const [
    selectedActivity,
    setSelectedActivity,
  ] = useState<{ provider: string; providerActivityId: string } | null>(null)


  useEffect(() => {
    let mounted = true

    fetchActivities()
      .then((data) => {
        if (mounted) {
          setActivities(
            data,
          )
        }
      })
      .catch((reason: unknown) => {
        if (!mounted) {
          return
        }

        setError(
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de charger '
                + 'les activités.'
              ),
        )
      })
      .finally(() => {
        if (mounted) {
          setLoading(
            false,
          )
        }
      })

    return () => {
      mounted = false
    }
  }, [])


  useEffect(() => {
    if (activities.length === 0) {
      setTrainingSessions(
        [],
      )

      return
    }

    let cancelled = false

    const timestamps =
      activities
        .map(
          (activity) =>
            new Date(
              activity.start_at_local
              ?? activity.start_at,
            ).getTime(),
        )
        .filter(
          (value) =>
            Number.isFinite(
              value,
            ),
        )

    if (timestamps.length === 0) {
      return
    }

    const start =
      formatIsoDate(
        new Date(
          Math.min(
            ...timestamps,
          ),
        ),
      )

    const end =
      formatIsoDate(
        new Date(
          Math.max(
            ...timestamps,
          ),
        ),
      )

    void fetchTrainingSessions(
      start,
      end,
    )
      .then((sessions) => {
        if (!cancelled) {
          setTrainingSessions(
            sessions,
          )
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTrainingSessions(
            [],
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    activities,
  ])


  const sportOptions =
    useMemo(
      () => (
        Array.from(
          new Set(
            activities.map(
              (activity) =>
                activity.sport_type,
            ),
          ),
        ).sort(
          (left, right) =>
            formatSportType(
              left,
            ).localeCompare(
              formatSportType(
                right,
              ),
              'fr',
            ),
        )
      ),
      [
        activities,
      ],
    )


  const filteredActivities =
    useMemo(
      () => {
        const normalizedSearch =
          search
            .trim()
            .toLocaleLowerCase(
              'fr',
            )

        const cutoff =
          getPeriodCutoff(
            period,
          )

        const result =
          activities.filter(
            (activity) => {
              const activityDate =
                new Date(
                  activity.start_at_local
                  ?? activity.start_at,
                )

              if (
                cutoff
                && activityDate < cutoff
              ) {
                return false
              }

              if (
                sport !== 'all'
                && activity.sport_type
                  !== sport
              ) {
                return false
              }

              if (
                normalizedSearch
                && !(
                  activity.name
                    .toLocaleLowerCase(
                      'fr',
                    )
                    .includes(
                      normalizedSearch,
                    )
                  || formatSportType(
                    activity.sport_type,
                  )
                    .toLocaleLowerCase(
                      'fr',
                    )
                    .includes(
                      normalizedSearch,
                    )
                )
              ) {
                return false
              }

              return true
            },
          )

        return result.sort(
          (left, right) =>
            compareActivities(
              left,
              right,
              sort,
            ),
        )
      },
      [
        activities,
        period,
        search,
        sort,
        sport,
      ],
    )


  const summary =
    useMemo(
      () => {
        let distanceM = 0
        let durationSeconds = 0
        let elevationM = 0

        for (
          const activity
          of filteredActivities
        ) {
          distanceM +=
            activity.distance_m
            ?? 0

          durationSeconds +=
            activity.moving_time_seconds
            ?? activity.elapsed_time_seconds
            ?? 0

          elevationM +=
            activity.elevation_gain_m
            ?? 0
        }

        return {
          count:
            filteredActivities.length,
          distanceM,
          durationSeconds,
          elevationM,
        }
      },
      [
        filteredActivities,
      ],
    )


  const sessionsByActivityId =
    useMemo(
      () => {
        const result =
          new Map<
            string,
            TrainingSession
          >()

        for (
          const session
          of trainingSessions
        ) {
          if (
            session.activityId
          ) {
            result.set(
              session.activityId,
              session,
            )
          }
        }

        return result
      },
      [
        trainingSessions,
      ],
    )


  const selectedSession =
    selectedSessionId
      ? trainingSessions.find(
          (session) =>
            session.id
            === selectedSessionId,
        )
      : undefined


  const filtersAreActive = (
    search.trim() !== ''
    || period !== '30d'
    || sport !== 'all'
    || sort !== 'recent'
  )


  function resetFilters() {
    setSearch('')
    setPeriod('30d')
    setSport('all')
    setSort('recent')
  }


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
          max-w-[1240px]
          px-3
          py-4
          sm:px-5
          lg:py-5
        "
      >
        <PageHeader eyebrow="Historique" title="Activités" description="Historique des activités synchronisées et séances associées." />


        {!loading && !error && (
          <ActivitySummaryCard
            count={
              summary.count
            }
            distanceM={
              summary.distanceM
            }
            durationSeconds={
              summary.durationSeconds
            }
            elevationM={
              summary.elevationM
            }
          />
        )}


        {/* =================================================
            FILTER BAR
            ================================================= */}

        {!loading && !error && (
          <section
            className="
              mt-3
              rounded-[13px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface)]
              p-3
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]
            "
          >
            <div
              className="
                flex
                flex-col
                gap-2.5
                xl:flex-row
                xl:items-center
              "
            >
              <label
                className="
                  flex
                  h-10
                  min-w-0
                  flex-1
                  items-center
                  gap-2.5
                  rounded-[9px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                  transition
                  focus-within:border-emerald-500/35
                  focus-within:bg-[var(--oc-surface-hover)]
                  dark:border-[var(--oc-border)]
                  dark:bg-[var(--oc-surface)]/[0.025]
                  dark:focus-within:bg-[var(--oc-surface-hover)]/[0.035]
                "
              >
                <Search
                  className="
                    h-4
                    w-4
                    shrink-0
                    text-[var(--oc-muted-soft)]
                  "
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value,
                    )
                  }
                  placeholder="Rechercher une activité…"
                  className="
                    min-w-0
                    flex-1
                    bg-transparent
                    text-[12px]
                    text-[var(--oc-text-secondary)]
                    outline-none
                    placeholder:text-[var(--oc-muted-soft)]
                    dark:text-[var(--oc-muted-soft)]
                  "
                />
              </label>


              <div
                className="
                  grid
                  grid-cols-2
                  gap-2
                  sm:grid-cols-3
                  xl:flex
                "
              >
                <select
                  value={period}
                  onChange={(event) => {
                    setPeriod(
                      event.target
                        .value as PeriodFilter,
                    )
                  }}
                  className="
                    h-10
                    rounded-[9px]
                    border
                    border-[var(--oc-border)]
                    bg-[var(--oc-surface-muted)]
                    px-3
                    text-[11px]
                    font-medium
                    text-[var(--oc-text-secondary)]
                    outline-none
                    transition
                    focus:border-emerald-500/35
                    dark:border-[var(--oc-border)]
                    dark:bg-[var(--oc-surface)]/[0.025]
                    dark:text-[var(--oc-muted-soft)]
                  "
                  aria-label="Période"
                >
                  <option value="30d">
                    30 jours
                  </option>

                  <option value="3m">
                    3 mois
                  </option>

                  <option value="6m">
                    6 mois
                  </option>

                  <option value="1y">
                    1 an
                  </option>

                  <option value="all">
                    Toutes les dates
                  </option>
                </select>


                <select
                  value={sport}
                  onChange={(event) =>
                    setSport(
                      event.target.value,
                    )
                  }
                  className="
                    h-10
                    min-w-0
                    rounded-[9px]
                    border
                    border-[var(--oc-border)]
                    bg-[var(--oc-surface-muted)]
                    px-3
                    text-[11px]
                    font-medium
                    text-[var(--oc-text-secondary)]
                    outline-none
                    transition
                    focus:border-emerald-500/35
                    dark:border-[var(--oc-border)]
                    dark:bg-[var(--oc-surface)]/[0.025]
                    dark:text-[var(--oc-muted-soft)]
                  "
                  aria-label="Sport"
                >
                  <option value="all">
                    Tous les sports
                  </option>

                  {sportOptions.map(
                    sportType => (
                      <option
                        key={sportType}
                        value={sportType}
                      >
                        {
                          formatSportType(
                            sportType,
                          )
                        }
                      </option>
                    ),
                  )}
                </select>


                <select
                  value={sort}
                  onChange={(event) => {
                    setSort(
                      event.target
                        .value as SortOption,
                    )
                  }}
                  className="
                    col-span-2
                    h-10
                    rounded-[9px]
                    border
                    border-[var(--oc-border)]
                    bg-[var(--oc-surface-muted)]
                    px-3
                    text-[11px]
                    font-medium
                    text-[var(--oc-text-secondary)]
                    outline-none
                    transition
                    focus:border-emerald-500/35
                    sm:col-span-1
                    dark:border-[var(--oc-border)]
                    dark:bg-[var(--oc-surface)]/[0.025]
                    dark:text-[var(--oc-muted-soft)]
                  "
                  aria-label="Tri"
                >
                  <option value="recent">
                    Plus récentes
                  </option>

                  <option value="oldest">
                    Plus anciennes
                  </option>

                  <option value="distance">
                    Plus longues
                  </option>

                  <option value="duration">
                    Durée
                  </option>

                  <option value="elevation">
                    Dénivelé
                  </option>
                </select>
              </div>


              {filtersAreActive && (
                <button
                  type="button"
                  onClick={
                    resetFilters
                  }
                  className="
                    flex
                    h-10
                    shrink-0
                    items-center
                    justify-center
                    gap-1.5
                    rounded-[9px]
                    border
                    border-[var(--oc-border)]
                    px-3
                    text-[10px]
                    font-semibold
                    text-[var(--oc-muted-soft)]
                    transition
                    hover:bg-[var(--oc-surface-muted)]
                    hover:text-[var(--oc-text-secondary)]
                    dark:border-[var(--oc-border)]
                    dark:hover:bg-[var(--oc-surface)]/[0.035]
                    dark:hover:text-[var(--oc-muted-soft)]
                  "
                >
                  <FilterX
                    className="
                      h-3.5
                      w-3.5
                    "
                  />

                  Réinitialiser
                </button>
              )}
            </div>


            <div
              className="
                mt-3
                flex
                flex-wrap
                items-center
                justify-between
                gap-2
                border-t
                border-[var(--oc-border)]
                pt-2.5
                text-[10px]
                text-[var(--oc-muted-soft)]
                dark:border-[var(--oc-border)]
                dark:text-[var(--oc-muted)]
              "
            >
              <span>
                {
                  filteredActivities.length
                }
                {' activité'}
                {
                  filteredActivities.length
                  > 1
                    ? 's'
                    : ''
                }
                {' affichée'}
                {
                  filteredActivities.length
                  > 1
                    ? 's'
                    : ''
                }
                {' sur '}
                {activities.length}
              </span>

              <span
                className="
                  flex
                  items-center
                  gap-1.5
                "
              >
                <ArrowDownUp
                  className="
                    h-3
                    w-3
                  "
                />

                {
                  formatSortLabel(
                    sort,
                  )
                }
              </span>
            </div>
          </section>
        )}


        {/* =================================================
            ACTIVITIES
            ================================================= */}

        <section
          className="
            mt-3
            overflow-hidden
            rounded-[13px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            dark:border-[var(--oc-border)]
            dark:bg-[var(--oc-surface)]
          "
        >
          {loading && (
            <div
              className="
                flex
                min-h-[240px]
                items-center
                justify-center
              "
            >
              <span
                className="
                  h-5
                  w-5
                  animate-spin
                  rounded-full
                  border-2
                  border-emerald-500/20
                  border-t-emerald-500
                "
              />
            </div>
          )}


          {!loading && error && (
            <div
              className="
                m-3
                rounded-[10px]
                border
                border-red-500/15
                bg-red-50
                px-3
                py-3
                text-[11px]
                text-red-600
                dark:bg-red-500/[0.06]
                dark:text-red-400
              "
            >
              {error}
            </div>
          )}


          {!loading
            && !error
            && activities.length === 0
            && (
              <EmptyActivityState
                title="Aucune activité disponible"
                description="
                  Les activités synchronisées
                  apparaîtront ici.
                "
              />
            )}


          {!loading
            && !error
            && activities.length > 0
            && filteredActivities.length === 0
            && (
              <div
                className="
                  px-4
                  py-10
                  text-center
                "
              >
                <p
                  className="
                    text-[12px]
                    font-semibold
                    text-[var(--oc-text-secondary)]
                    dark:text-[var(--oc-muted-soft)]
                  "
                >
                  Aucun résultat
                </p>

                <p
                  className="
                    mt-1
                    text-[10px]
                    text-[var(--oc-muted-soft)]
                  "
                >
                  Aucune activité ne correspond
                  aux filtres sélectionnés.
                </p>

                <button
                  type="button"
                  onClick={
                    resetFilters
                  }
                  className="
                    mt-3
                    rounded-[8px]
                    border
                    border-emerald-500/25
                    bg-emerald-500/[0.06]
                    px-3
                    py-1.5
                    text-[10px]
                    font-semibold
                    text-emerald-700
                    transition
                    hover:bg-emerald-500/[0.10]
                    dark:text-emerald-400
                  "
                >
                  Réinitialiser
                </button>
              </div>
            )}


          {!loading
            && !error
            && filteredActivities.length > 0
            && (
              <>
                {/* TABLE DESKTOP */}

                <div
                  className="
                    hidden
                    md:block
                  "
                >
                  <table
                    className="
                      w-full
                      border-collapse
                    "
                  >
                    <thead
                      className="
                        bg-[var(--oc-surface-muted)]
                        dark:bg-[var(--oc-surface)]/[0.018]
                      "
                    >
                      <tr
                        className="
                          border-b
                          border-[var(--oc-border)]
                          dark:border-[var(--oc-border)]
                        "
                      >
                        <ActivityTableHeader>
                          Date
                        </ActivityTableHeader>

                        <ActivityTableHeader>
                          Activité
                        </ActivityTableHeader>

                        <ActivityTableHeader>
                          Sport
                        </ActivityTableHeader>

                        <ActivityTableHeader
                          align="right"
                        >
                          Distance
                        </ActivityTableHeader>

                        <ActivityTableHeader
                          align="right"
                        >
                          Durée
                        </ActivityTableHeader>

                        <ActivityTableHeader
                          align="right"
                          hiddenOnTablet
                        >
                          Allure
                        </ActivityTableHeader>

                        <ActivityTableHeader
                          align="right"
                          hiddenOnTablet
                        >
                          D+
                        </ActivityTableHeader>

                        <ActivityTableHeader
                          align="right"
                        >
                          Action
                        </ActivityTableHeader>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredActivities.map(
                        activity => (
                          <ActivityDesktopRow
                            key={
                              `${activity.provider}-`
                              + activity
                                .provider_activity_id
                            }
                            activity={
                              activity
                            }
                            session={
                              activity.id
                                ? sessionsByActivityId.get(
                                    activity.id,
                                  )
                                : undefined
                            }
                            onOpenSession={
                              setSelectedSessionId
                            }
                            onOpenActivity={(activity) => setSelectedActivity({ provider: activity.provider, providerActivityId: activity.provider_activity_id })}
                          />
                        ),
                      )}
                    </tbody>
                  </table>
                </div>


                {/* MOBILE */}

                <div
                  className="
                    divide-y
                    divide-black/[0.055]
                    dark:divide-white/[0.055]
                    md:hidden
                  "
                >
                  {filteredActivities.map(
                    activity => (
                      <ActivityMobileCard
                        key={
                          `${activity.provider}-`
                          + activity
                            .provider_activity_id
                        }
                        activity={
                          activity
                        }
                        session={
                          activity.id
                            ? sessionsByActivityId.get(
                                activity.id,
                              )
                            : undefined
                        }
                        onOpenSession={
                          setSelectedSessionId
                        }
                        onOpenActivity={(activity) => setSelectedActivity({ provider: activity.provider, providerActivityId: activity.provider_activity_id })}
                      />
                    ),
                  )}
                </div>
              </>
            )}
        </section>
      </div>


      <SidePanel
        open={Boolean(selectedActivity)}
        eyebrow="Données COROS"
        title="Fiche détaillée de l'activité"
        onClose={() => setSelectedActivity(null)}
      >
        {selectedActivity && (
          <ActivityDetailPanel provider={selectedActivity.provider} providerActivityId={selectedActivity.providerActivityId} />
        )}
      </SidePanel>

      <SidePanel
        open={
          Boolean(
            selectedSession,
          )
        }
        eyebrow="Activité"
        title={
          selectedSession?.title
          ?? 'Détail de la séance'
        }
        onClose={() =>
          setSelectedSessionId(
            null,
          )
        }
      >
        {selectedSession && (
          <TrainingDetails
            session={
              selectedSession
            }
            onValidateSession={async (
              activityId,
              shoeId,
            ) => {
              const result =
                await validateTrainingSession(
                  selectedSession.id,
                  activityId,
                  shoeId,
                )

              setTrainingSessions(
                current =>
                  current.map(
                    session =>
                      session.id
                      === result.session.id
                        ? result.session
                        : session,
                  ),
              )

              return result.analysis
            }}
          />
        )}
      </SidePanel>
    </main>
  )
}
