/**
 * Carte d'une sortie dans le fil des activités (OpenCoach Allure, lot 4) :
 * vignette, titre, chiffres en grand et séance du coach associée.
 * Toute la carte ouvre la page de la sortie.
 */

import {
  CalendarCheck,
  ChevronRight,
} from 'lucide-react'

import type {
  ActivityPreview,
  ActivitySummary,
} from '../../../core/activities'

import type {
  TrainingSession,
} from '../../training/types'

import {
  ActivityThumb,
} from './ActivityThumb'

import {
  activityMetrics,
} from './feed'

import {
  sportFamily,
} from './sport'

import {
  formatSportType,
} from './utils'


function formatWhen(
  value: string,
): string {
  const date = new Date(value)
  const day = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date)
  const time = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)

  return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time}`
}


export function ActivityFeedCard({
  activity,
  preview,
  session,
  onOpenActivity,
  onOpenSession,
}: {
  activity: ActivitySummary
  preview?: ActivityPreview
  session?: TrainingSession
  onOpenActivity: (activity: ActivitySummary) => void
  onOpenSession: (sessionId: string) => void
}) {
  const family = sportFamily(activity.sport_type)
  const metrics = activityMetrics(activity)

  return (
    <article
      className="
        group relative rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]
        transition hover:border-[var(--oc-border-strong)]
      "
    >
      <button
        type="button"
        onClick={() => onOpenActivity(activity)}
        className="flex w-full items-center gap-4 p-4 text-left sm:p-5"
        aria-label={`Ouvrir ${activity.name}`}
      >
        <ActivityThumb preview={activity.id ? preview : undefined} family={family} />

        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[var(--oc-muted)]">
            {formatWhen(activity.start_at_local ?? activity.start_at)}
            {' · '}
            {formatSportType(activity.sport_type)}
          </p>

          <h3 className="mt-0.5 truncate text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)] sm:text-[19px]">
            {activity.name}
          </h3>

          {metrics.length > 0 && (
            <dl className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 sm:gap-x-5">
              {metrics.map((metric, index) => (
                <div key={metric.label} className={index >= 3 ? 'hidden min-w-0 sm:block xl:hidden 2xl:block' : 'min-w-0'}>
                  <dt className="text-[13px] text-[var(--oc-muted)]">
                    {metric.label}
                  </dt>
                  <dd className="text-[18px] font-bold leading-tight tabular-nums tracking-[-0.02em] text-[var(--oc-text)] sm:text-[20px]">
                    {metric.value}
                    {metric.unit && (
                      <span className="ml-0.5 text-[13px] font-semibold text-[var(--oc-muted)]">
                        {metric.unit}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <ChevronRight
          className="hidden h-5 w-5 shrink-0 text-[var(--oc-muted-soft)] transition group-hover:translate-x-0.5 group-hover:text-[var(--oc-text)] sm:block"
          aria-hidden="true"
        />
      </button>

      {session && (
        <div className="border-t border-[var(--oc-border)] px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => onOpenSession(session.id)}
            className="oc-tap inline-flex max-w-full items-center gap-2 text-[13px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]"
          >
            <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Séance du coach : {session.title}</span>
          </button>
        </div>
      )}
    </article>
  )
}
