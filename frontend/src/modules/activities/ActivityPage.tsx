import {
  PageHeader,
} from '../../design-system/components/PageHeader'

import {
  ActivitySummaryCard,
} from './ActivityPage/ActivitySummaryCard'

import {
  ActivityFilterBar,
} from './ActivityPage/ActivityFilterBar'

import {
  ActivityList,
} from './ActivityPage/ActivityList'

import {
  ActivityPanels,
} from './ActivityPage/ActivityPanels'

import {
  useActivityPage,
} from './ActivityPage/useActivityPage'

import {
  ActivityDetailPage,
} from './ActivityDetailPage/ActivityDetailPage'


export function ActivityPage() {
  const page =
    useActivityPage()

  const {
    loading,
    error,
    summary,
    selectedActivity,
    setSelectedActivity,
  } = page

  if (selectedActivity) {
    return (
      <main className="oc-app-shell min-h-screen">
        <div className="mx-auto max-w-[1240px] px-3 py-4 sm:px-5 lg:py-5">
          <ActivityDetailPage
            activity={selectedActivity}
            onBack={() => setSelectedActivity(null)}
            onNavigate={setSelectedActivity}
          />
        </div>
      </main>
    )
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
          <ActivityFilterBar page={page} />
        )}


        {/* =================================================
            ACTIVITIES
            ================================================= */}

        <ActivityList page={page} />
      </div>


      <ActivityPanels page={page} />
    </main>
  )
}
