import {
  Activity,
  Link2,
  LoaderCircle,
  Unlink,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  fetchRaceActivityCandidates,
} from '../../../core/races/api'

import {
  useRaces,
} from '../raceStore'

import { FitImportButton } from '../../activities/FitImportButton'

import type {
  Race,
  RaceActivityCandidate,
} from '../types'

import {
  formatActivityCandidate,
} from './utils'


export function RaceActivitySection({
  race,
}: {
  race: Race
}) {
  const {
    setRaceActivity,
  } = useRaces()

  const [
    activities,
    setActivities,
  ] = useState<
    RaceActivityCandidate[]
  >([])

  const [
    loading,
    setLoading,
  ] = useState(false)

  const [
    saving,
    setSaving,
  ] = useState(false)

  // Relit les sorties du jour après l'import d'un fichier FIT.
  const [reloadKey, setReloadKey] = useState(0)

  const [
    error,
    setError,
  ] = useState<
    string | null
  >(null)


  useEffect(
    () => {
      let cancelled = false

      async function loadActivities() {
        setLoading(true)
        setError(null)

        try {
          const result =
            await fetchRaceActivityCandidates(
              race.id,
            )

          if (!cancelled) {
            setActivities(
              result,
            )
          }
        } catch (caughtError) {
          if (!cancelled) {
            setError(
              caughtError instanceof Error
                ? caughtError.message
                : (
                    'Impossible de charger '
                    + 'les activités.'
                  ),
            )
          }
        } finally {
          if (!cancelled) {
            setLoading(false)
          }
        }
      }

      void loadActivities()

      return () => {
        cancelled = true
      }
    },
    [race.id, reloadKey],
  )


  async function handleLink(
    activityId: string,
  ) {
    setSaving(true)
    setError(null)

    try {
      await setRaceActivity(
        race.id,
        activityId,
      )
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : (
              'Impossible d’associer '
              + 'l’activité.'
            ),
      )
    } finally {
      setSaving(false)
    }
  }


  async function handleUnlink() {
    setSaving(true)
    setError(null)

    try {
      await setRaceActivity(
        race.id,
        undefined,
      )
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : (
              'Impossible de dissocier '
              + 'l’activité.'
            ),
      )
    } finally {
      setSaving(false)
    }
  }


  const linkedActivity =
    race.activityId
      ? activities.find(
          (activity) =>
            activity.id
            === race.activityId,
        )
      : undefined


  return (
    <section
      className="
        space-y-4
        rounded-xl
        border
        border-[var(--oc-border)] dark:border-[var(--oc-border)]
        p-4
      "
    >
      <div
        className="
          flex items-start
          justify-between
          gap-3
        "
      >
        <div
          className="
            flex items-start
            gap-3
          "
        >
          <div
            className="
              flex size-9
              shrink-0
              items-center
              justify-center
              rounded-xl
              bg-[var(--oc-surface-muted)] dark:bg-[var(--oc-surface-muted)]
              text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
            "
          >
            <Activity
              size={17}
            />
          </div>

          <div>
            <h3
              className="
                font-semibold
                text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]
              "
            >
              Activité réelle
            </h3>

            <p
              className="
                mt-1
                text-sm
                text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
              "
            >
              La sortie associée (COROS,
              Intervals.icu ou fichier FIT)
              devient la source prioritaire
              du résultat réel.
            </p>
          </div>
        </div>

        {race.activityId && (
          <span
            className="
              rounded-full
              bg-[var(--oc-accent-soft)]
              px-2
              py-0.5
              text-[13px]
              font-semibold
              text-[var(--oc-accent)]
             
            "
          >
            Associée
          </span>
        )}
      </div>


      {!race.activityId && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-[var(--oc-muted)]">
            Sortie absente ? Importe le fichier FIT exporté de Strava.
          </p>
          <FitImportButton
            raceId={race.id}
            label="Importer la sortie (FIT)"
            onImported={(result) => {
              setReloadKey(key => key + 1)
              void handleLink(result.activity_id)
            }}
          />
        </div>
      )}

      {error && (
        <div
          className="
            rounded-[9px]
            border
            border-red-500/15
            bg-red-50
            px-3
            py-2
            text-[13px]
            text-red-600
            dark:bg-red-500/[0.06]
            dark:text-red-400
            py-2
            text-sm
          "
        >
          {error}
        </div>
      )}


      {race.activityId ? (
        <div
          className="
            rounded-[11px]
            border
            border-[var(--oc-accent)]/30
            bg-[var(--oc-accent-soft)]
            p-3
           
           
          "
        >
          <div
            className="
              flex flex-col
              gap-3
              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >
            <div>
              <p
                className="
                  font-medium
                  text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]
                "
              >
                {linkedActivity?.name
                  ?? 'Activité associée'}
              </p>

              {linkedActivity ? (
                <p
                  className="
                    mt-1
                    text-sm
                    text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
                  "
                >
                  {formatActivityCandidate(
                    linkedActivity,
                  )}
                </p>
              ) : (
                <p
                  className="
                    mt-1
                    text-sm
                    text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
                  "
                >
                  Les données de cette activité
                  sont utilisées comme résultat
                  réel de la course.
                </p>
              )}
            </div>

            <button
              type="button"
              className="
                inline-flex
                h-8
                items-center
                gap-1.5
                rounded-[8px]
                border
                border-[var(--oc-border)]
                px-2.5
                text-[13px]
                font-semibold
                text-[var(--oc-muted)]
                transition
                hover:bg-[var(--oc-surface-muted)]
                dark:border-[var(--oc-border)]
                dark:text-[var(--oc-muted-soft)]
                dark:hover:bg-[var(--oc-surface-hover)]
              "
              disabled={saving}
              onClick={() =>
                void handleUnlink()
              }
            >
              {saving ? (
                <LoaderCircle
                  size={15}
                  className="animate-spin"
                />
              ) : (
                <Unlink
                  size={15}
                />
              )}

              Dissocier
            </button>
          </div>
        </div>
      ) : (
        <>
          {loading ? (
            <div
              className="
                flex items-center
                justify-center
                gap-2
                py-5
                text-sm
                text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
              "
            >
              <LoaderCircle
                size={17}
                className="animate-spin"
              />

              Recherche des activités…
            </div>
          ) : activities.length === 0 ? (
            <div
              className="
                rounded-xl
                border
                border-dashed
                border-[var(--oc-border)] dark:border-[var(--oc-border)]
                px-4 py-5
                text-center
                text-sm
                text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
              "
            >
              Aucune activité enregistrée
              le jour de cette course.
            </div>
          ) : (
            <div className="space-y-2">
              {activities.map(
                (activity) => (
                  <div
                    key={
                      activity.id
                    }
                    className="
                      flex flex-col
                      gap-3
                      rounded-xl
                      border
                      border-[var(--oc-border)] dark:border-[var(--oc-border)]
                      p-3
                      sm:flex-row
                      sm:items-center
                      sm:justify-between
                    "
                  >
                    <div className="min-w-0">
                      <p
                        className="
                          truncate
                          font-medium
                          text-[var(--oc-text-secondary)] dark:text-[var(--oc-text-secondary)]
                        "
                      >
                        {activity.name}
                      </p>

                      <p
                        className="
                          mt-1
                          text-sm
                          text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]
                        "
                      >
                        {formatActivityCandidate(
                          activity,
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="
                        inline-flex
                        h-8
                        items-center
                        gap-1.5
                        rounded-[8px]
                        border
                        border-[var(--oc-accent)]/30
                        bg-[var(--oc-accent-soft)]
                        px-2.5
                        text-[13px]
                        font-semibold
                        text-[var(--oc-accent)]
                        transition
                        hover:bg-[var(--oc-accent-soft)]
                       
                      "
                      disabled={saving}
                      onClick={() =>
                        void handleLink(
                          activity.id,
                        )
                      }
                    >
                      {saving ? (
                        <LoaderCircle
                          size={15}
                          className="animate-spin"
                        />
                      ) : (
                        <Link2
                          size={15}
                        />
                      )}

                      Associer
                    </button>
                  </div>
                ),
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
