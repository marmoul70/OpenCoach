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
    [race.id],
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
              Une activité Intervals.icu
              associée devient la source
              prioritaire du résultat réel.
            </p>
          </div>
        </div>

        {race.activityId && (
          <span
            className="
              rounded-full
              bg-emerald-500/[0.08]
              px-2
              py-0.5
              text-[8px]
              font-semibold
              text-emerald-700
              dark:text-emerald-400
            "
          >
            Intervals.icu
          </span>
        )}
      </div>


      {error && (
        <div
          className="
            rounded-[9px]
            border
            border-red-500/15
            bg-red-50
            px-3
            py-2
            text-[10px]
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
            border-emerald-500/15
            bg-emerald-500/[0.045]
            p-3
            dark:border-emerald-400/15
            dark:bg-emerald-400/[0.04]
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
                text-[9.5px]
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
                        border-emerald-500/25
                        bg-emerald-500/[0.07]
                        px-2.5
                        text-[9.5px]
                        font-semibold
                        text-emerald-700
                        transition
                        hover:bg-emerald-500/[0.12]
                        dark:text-emerald-400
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
