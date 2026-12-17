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
  compareActivities,
  formatSportType,
} from './utils'

import {
  activityDate,
  familyCounts,
  periodBuckets,
  periodRange,
  totalsOf,
} from './period'

import { sportFamily, type SportFamily } from './sport'

import type {
  PeriodFilter,
  SortOption,
} from './utils'


const DEFAULT_PERIOD: PeriodFilter = '7d'

/** Premier jour chargé : la période et celle d'avant, pour l'écart (``null`` : tout l'historique). */
function periodSince(period: PeriodFilter): string | null {
  const { previousStart } = periodRange(period)
  return previousStart ? formatIsoDate(previousStart) : null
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
    loadedActivities,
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
  ] = useState<SportFamily | 'all'>('all')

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

  // Seules les sorties de la période choisie et de celle d'avant sont demandées au serveur ;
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
    if (loadedActivities.length === 0) {
      setTrainingSessions(
        [],
      )

      return
    }

    let cancelled = false

    const timestamps =
      loadedActivities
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
    loadedActivities,
  ])


  // Sorties de la période, tous sports confondus.
  const activities = useMemo(() => {
    const { start } = periodRange(period)
    return start ? loadedActivities.filter(activity => activityDate(activity) >= start) : loadedActivities
  }, [loadedActivities, period])

  const matches = useCallback((activity: ActivitySummary) => {
    const wanted = search.trim().toLocaleLowerCase('fr')
    return (sport === 'all' || sportFamily(activity.sport_type) === sport)
      && (
        !wanted
        || activity.name.toLocaleLowerCase('fr').includes(wanted)
        || formatSportType(activity.sport_type).toLocaleLowerCase('fr').includes(wanted)
      )
  }, [search, sport])

  const sportCounts = useMemo(() => familyCounts(activities, sport), [activities, sport])

  const filteredActivities = useMemo(
    () => activities.filter(matches).sort((left, right) => compareActivities(left, right, sort)),
    [activities, matches, sort],
  )

  const summary = useMemo(() => totalsOf(filteredActivities), [filteredActivities])
  const buckets = useMemo(() => periodBuckets(filteredActivities, period), [filteredActivities, period])

  // Mêmes filtres sur la période d'avant, de même longueur.
  const previousSummary = useMemo(() => {
    const { start, previousStart } = periodRange(period)
    return totalsOf(start && previousStart
      ? loadedActivities.filter(activity => {
          const date = activityDate(activity)
          return date >= previousStart && date < start && matches(activity)
        })
      : [])
  }, [loadedActivities, matches, period])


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


  const filtersAreActive = (
    search.trim() !== ''
    || sport !== 'all'
    || sort !== 'recent'
  )


  function resetFilters() {
    setSearch('')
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
    selectedActivity,
    setSelectedActivity,
    sportCounts,
    filteredActivities,
    summary,
    previousSummary,
    buckets,
    sessionsByActivityId,
    filtersAreActive,
    resetFilters,
    reloadActivities,
  }
}


export type ActivityPageState =
  ReturnType<typeof useActivityPage>
