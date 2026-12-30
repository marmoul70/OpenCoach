/**
 * Fil des activités : cartes regroupées par semaine (tri chronologique),
 * ou liste simple pour les autres tris.
 */

import { openSessionPage } from '../../training/sessionRoute'
import { useState } from 'react'

import { LoadingBar } from '../../../components/feedback/OpenCoachLoadingScreen'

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
import { SkeletonBlocks, SkeletonCard, SkeletonTiles } from '../../../components/feedback/Skeletons'


const PAGE_SIZE = 50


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
  const [paging, setPaging] = useState<{ source: ActivitySummary[]; count: number }>({ source: [], count: PAGE_SIZE })
  const {
    activities,
    loading,
    refreshing,
    period,
    setPeriod,
    error,
    sort,
    previews,
    filteredActivities,
    sessionsByActivityId,
    setSelectedActivity,
    resetFilters,
  } = page

  if (loading) {
    return (
      <SkeletonBlocks label="Chargement des activités">
        <SkeletonCard lines={3} className="min-h-[200px]" />
        <SkeletonTiles count={4} className="grid-cols-[minmax(0,1fr)] xl:grid-cols-2" tile="h-28" />
      </SkeletonBlocks>
    )
  }

  if (error) {
    return (
      <p className="rounded-[14px] border border-[var(--oc-danger)]/30 bg-[var(--oc-danger-soft)] p-4 text-[14px] text-[var(--oc-danger)]">
        {error}
      </p>
    )
  }

  if (activities.length === 0 && period !== 'all') {
    return (
      <EmptyState
        title="Aucune sortie sur cette période"
        description="Choisis une période plus longue pour voir tes sorties plus anciennes."
        action={{ label: 'Tout afficher', onClick: () => setPeriod('all') }}
      />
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

  // Affichage par paquets : une longue période ne dessine pas des centaines de cartes d'un coup.
  const count = paging.source === filteredActivities ? paging.count : PAGE_SIZE
  const visible = filteredActivities.slice(0, count)
  const remaining = filteredActivities.length - visible.length
  const more = (
    <>
      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setPaging({ source: filteredActivities, count: count + PAGE_SIZE })}
          className="mt-4 w-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 text-[15px] font-semibold text-[var(--oc-accent)] hover:border-[var(--oc-border-strong)]"
        >
          Voir plus ({remaining} sortie{remaining > 1 ? 's' : ''})
        </button>
      )}
    </>
  )
  const refreshBar = refreshing && (
    <div className="mb-3" aria-label="Chargement de la période"><LoadingBar /></div>
  )

  const renderCard = (activity: ActivitySummary) => (
    <ActivityFeedCard
      key={`${activity.provider}-${activity.provider_activity_id}`}
      activity={activity}
      preview={activity.id ? previews[activity.id] : undefined}
      session={activity.id ? sessionsByActivityId.get(activity.id) : undefined}
      onOpenSession={openSessionPage}
      onOpenActivity={(item) => setSelectedActivity({
        provider: item.provider,
        providerActivityId: item.provider_activity_id,
      })}
    />
  )

  if (sort !== 'recent' && sort !== 'oldest') {
    return (
      <div>
        {refreshBar}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-2 xl:items-start xl:gap-4">
          {visible.map(renderCard)}
        </div>
        {more}
      </div>
    )
  }

  return (
    <div>
    {refreshBar}
    <div className="space-y-7">
      {groupByWeek(visible).map((week) => (
        <section key={week.monday} aria-label={weekTitle(week.monday)}>
          <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-1">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
              {weekTitle(week.monday)}
            </h2>
            <p className="text-[13px] font-medium tabular-nums text-[var(--oc-muted)]">
              {weekTotals(week.activities)}
            </p>
          </header>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-2 xl:items-start xl:gap-4">
            {week.activities.map(renderCard)}
          </div>
        </section>
      ))}
    </div>
    {more}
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
    <div className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center">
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
          className="mt-4 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)]"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
