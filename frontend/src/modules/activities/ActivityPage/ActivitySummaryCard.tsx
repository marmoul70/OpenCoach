import {
  Activity,
  Clock3,
  Gauge,
  Mountain,
  Route,
} from 'lucide-react'

import {
  formatSummaryDistance,
  formatSummaryDuration,
  calculatePaceSecondsPerKm,
  formatPaceSeconds,
  formatSummaryElevation,
} from './utils'

import {
  SummaryMetric,
} from './parts'


export function ActivitySummaryCard({
  count,
  distanceM,
  durationSeconds,
  elevationM,
}: {
  count: number
  distanceM: number
  durationSeconds: number
  elevationM: number
}) {
  const averagePace =
    calculatePaceSecondsPerKm(
      distanceM,
      durationSeconds,
    )

  return (
    <section
      className="
        overflow-hidden
        rounded-[13px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-[var(--oc-border)]
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          grid
          grid-cols-2
          sm:grid-cols-5
        "
      >
        <SummaryMetric
          icon={
            <Activity
              className="
                h-4
                w-4
              "
            />
          }
          value={
            count.toLocaleString(
              'fr-FR',
            )
          }
          label="Activités"
        />

        <SummaryMetric
          icon={
            <Route
              className="
                h-4
                w-4
              "
            />
          }
          value={
            formatSummaryDistance(
              distanceM,
            )
          }
          label="Distance"
        />

        <SummaryMetric
          icon={
            <Clock3
              className="
                h-4
                w-4
              "
            />
          }
          value={
            formatSummaryDuration(
              durationSeconds,
            )
          }
          label="Temps"
        />

        <SummaryMetric
          icon={
            <Mountain
              className="
                h-4
                w-4
              "
            />
          }
          value={
            formatSummaryElevation(
              elevationM,
            )
          }
          label="Dénivelé"
        />

        <SummaryMetric
          icon={
            <Gauge
              className="
                h-4
                w-4
              "
            />
          }
          value={
            averagePace == null
              ? '—'
              : (
                  formatPaceSeconds(
                    averagePace,
                  )
                  + '/km'
                )
          }
          label="Allure moy."
          wideOnMobile
        />
      </div>
    </section>
  )
}
