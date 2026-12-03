import {
  ActivityTableHeader,
  EmptyActivityState,
} from './parts'

import {
  ActivityDesktopRow,
} from './ActivityDesktopRow'

import {
  ActivityMobileCard,
} from './ActivityMobileCard'

import type {
  ActivityPageState,
} from './useActivityPage'


/** Liste des activités filtrées (tableau sur ordinateur, cartes sur mobile). */
export function ActivityList({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    activities,
    loading,
    error,
    setSelectedSessionId,
    setSelectedActivity,
    filteredActivities,
    sessionsByActivityId,
    resetFilters,
  } = page

  return (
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
  )
}
