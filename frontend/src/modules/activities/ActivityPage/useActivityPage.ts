import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  activityPath,
  parseActivityPath,
  type ActivityRef,
} from '../activityRoute'

import {
  fetchActivities,
  fetchActivityPreviews,
} from '../../../core/activities'

import type {
  ActivityPreview,
  ActivitySummary,
} from '../../../core/activities'

import {
  fetchTrainingSessions,
} from '../../../core/training/api'

import type {
  TrainingSession,
} from '../../training/types'

import {
  formatIsoDate,
  getPeriodCutoff,
  compareActivities,
  formatSportType,
} from './utils'

import type {
  PeriodFilter,
  SortOption,
} from './utils'


const DEFAULT_PERIOD: PeriodFilter = '7d'

/** Premier jour chargé pour une période (``null`` : tout l'historique). */
function periodSince(period: PeriodFilter): string | null {
  const cutoff = getPeriodCutoff(period)
  return cutoff ? formatIsoDate(cutoff) : null
}

/** Vrai si les sorties chargées depuis ``loaded`` couvrent ``wanted``. */
function covers(loaded: string | null, wanted: string | null): boolean {
  if (loaded === null) return true
  return wanted !== null && wanted >= loaded
}

/**
 * Données de la page Activités : chargement, séances associées,
 * filtres (recherche, période, sport, tri) et résumé des activités filtrées.
 */
export function useActivityPage() {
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
    DEFAULT_PERIOD,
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



  // Vignettes (tracé ou profil cardiaque) : facultatives, la liste
  // s'affiche sans elles si l'appel échoue.
  const [
    previews,
    setPreviews,
  ] = useState<Record<string, ActivityPreview>>({})

  // Incrémenté après un import de fichier FIT pour relire la liste.
  const [reloadKey, setReloadKey] = useState(0)
  const reloadActivities = useCallback(() => setReloadKey(key => key + 1), [])

  // Seules les sorties de la période choisie sont demandées au serveur ;
  // une période plus courte que celle déjà chargée réutilise les données.
  const since = periodSince(period)
  const [loadedSince, setLoadedSince] = useState<string | null | undefined>(undefined)
  const fetchSince =
    loadedSince !== undefined && covers(loadedSince, since)
      ? loadedSince
      : since

  useEffect(() => {
    let mounted = true

    fetchActivityPreviews(fetchSince)
      .then((data) => {
        if (mounted) {
          setPreviews(data)
        }
      })
      .catch(() => {
        // Sans vignettes, les cartes affichent l'icône du sport.
      })

    return () => {
      mounted = false
    }
  }, [reloadKey, fetchSince])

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

  // La sortie ouverte suit l'adresse /activities/<fournisseur>/<id> :
  // lien partageable et bouton retour du navigateur.
  const [
    selectedActivity,
    setSelectedActivityState,
  ] = useState<ActivityRef | null>(
    () => parseActivityPath(window.location.pathname),
  )

  const setSelectedActivity = useCallback(
    (activity: ActivityRef | null) => {
      const path = activityPath(activity)
      if (window.location.pathname !== path) {
        window.history.pushState(null, '', path)
      }
      setSelectedActivityState(activity)
    },
    [],
  )

  useEffect(() => {
    const onPopState = () => {
      setSelectedActivityState(
        parseActivityPath(window.location.pathname),
      )
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])


  useEffect(() => {
    let mounted = true

    fetchActivities(fetchSince)
      .then((data) => {
        if (mounted) {
          setActivities(
            data,
          )
          setLoadedSince(fetchSince)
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
  }, [reloadKey, fetchSince])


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
    || period !== DEFAULT_PERIOD
    || sport !== 'all'
    || sort !== 'recent'
  )


  function resetFilters() {
    setSearch('')
    setPeriod(DEFAULT_PERIOD)
    setSport('all')
    setSort('recent')
  }

  return {
    activities,
    loading,
    // Une période plus longue est en cours de chargement : la liste reste affichée.
    refreshing: loadedSince !== undefined && fetchSince !== loadedSince,
    error,
    search,
    setSearch,
    period,
    setPeriod,
    sport,
    setSport,
    sort,
    setSort,
    previews,
    trainingSessions,
    setTrainingSessions,
    selectedSessionId,
    setSelectedSessionId,
    selectedActivity,
    setSelectedActivity,
    sportOptions,
    filteredActivities,
    summary,
    sessionsByActivityId,
    selectedSession,
    filtersAreActive,
    resetFilters,
    reloadActivities,
  }
}


export type ActivityPageState =
  ReturnType<typeof useActivityPage>
