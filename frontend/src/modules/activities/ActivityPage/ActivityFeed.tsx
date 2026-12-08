/**
 * Fil des activités : cartes regroupées par semaine (tri chronologique),
 * ou liste simple pour les autres tris.
 */

import type {
  ActivitySummary,
} from '../../../core/activities'

import {
  ActivityFeedCard,
} from './ActivityFeedCard'

import type {
  ActivityPageState,
} from './useActivityPage'

import {
  groupByWeek,
  weekTitle,
} from './feed'

import {
  formatSummaryDistance,
  formatSummaryDuration,
} from './utils'


function weekTotals(
  activities: ActivitySummary[],
): string {
  const distance = activities.reduce((sum, activity) => sum + (activity.distance_m ?? 0), 0)
  const seconds = activities.reduce(
    (sum, activity) => sum + (activity.moving_time_seconds ?? activity.elapsed_time_seconds ?? 0),
    0,
  )

  return [
    `${activities.length} ${activities.length > 1 ? 'sorties' : 'sortie'}`,
    distance > 0 ? formatSummaryDistance(distance) : null,
    seconds > 0 ? formatSummaryDuration(seconds) : null,
  ]
    .filter(Boolean)
    .join(' · ')
}


export function ActivityFeed({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    activities,
    loading,
    error,
    sort,
    previews,
    filteredActivities,
    sessionsByActivityId,
    setSelectedActivity,
    setSelectedSessionId,
    resetFilters,
  } = page

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center" aria-label="Chargement des activités">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--oc-accent)]/20 border-t-[var(--oc-accent)]" />
      </div>
    )
  }

  if (error) {
    return (
      <p className="rounded-[14px] border border-[var(--oc-danger)]/30 bg-[var(--oc-danger-soft)] p-4 text-[14px] text-[var(--oc-danger)]">
        {error}
      </p>
    )
  }

  if (activities.length === 0) {
    return (
      <EmptyState
        title="Aucune activité pour l'instant"
        description="Tes sorties synchronisées depuis la montre apparaîtront ici."
      />
    )
  }

  if (filteredActivities.length === 0) {
    return (
      <EmptyState
        title="Aucun résultat"
        description="Aucune sortie ne correspond aux filtres choisis."
        action={{ label: 'Tout afficher', onClick: resetFilters }}
      />
    )
  }

  const renderCard = (activity: ActivitySummary) => (
    <ActivityFeedCard
      key={`${activity.provider}-${activity.provider_activity_id}`}
      activity={activity}
      preview={activity.id ? previews[activity.id] : undefined}
      session={activity.id ? sessionsByActivityId.get(activity.id) : undefined}
      onOpenSession={setSelectedSessionId}
      onOpenActivity={(item) => setSelectedActivity({
        provider: item.provider,
        providerActivityId: item.provider_activity_id,
      })}
    />
  )

  if (sort !== 'recent' && sort !== 'oldest') {
    return (
      <div className="space-y-3">
        {filteredActivities.map(renderCard)}
      </div>
    )
  }

  return (
    <div className="space-y-7">
      {groupByWeek(filteredActivities).map((week) => (
        <section key={week.monday} aria-label={weekTitle(week.monday)}>
          <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-1">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
              {weekTitle(week.monday)}
            </h2>
            <p className="text-[13px] font-medium tabular-nums text-[var(--oc-muted)]">
              {weekTotals(week.activities)}
            </p>
          </header>

          <div className="space-y-3">
            {week.activities.map(renderCard)}
          </div>
        </section>
      ))}
    </div>
  )
}


function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: { label: string, onClick: () => void }
}) {
  return (
    <div className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-12 text-center">
      <p className="text-[16px] font-bold text-[var(--oc-text)]">
        {title}
      </p>
      <p className="mt-1 text-[14px] text-[var(--oc-muted)]">
        {description}
      </p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-4 rounded-full bg-[var(--oc-accent)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
