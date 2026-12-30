/**
 * « Cette semaine » de la page Renfo : chaque séance de renfo de la semaine en cours,
 * à faire (elle ouvre sa page), faite (avec la sortie de la montre associée et l'image
 * de résumé à partager) ou pas faite.
 */

import { CalendarCheck, Check, ChevronRight, Clock, Heart, Watch } from 'lucide-react'
import type { ReactNode } from 'react'

import { activityPath } from '../activities/activityRoute'
import { ShareSummaryButton } from '../training/GuidedStrength/GuidedStrength'
import { openSessionPage } from '../training/sessionRoute'
import { dayLabel } from './strengthPage'
import { weekLook, weekSummary } from './weekItems'
import type { StrengthWeekItem, WeekActivity } from './strengthPageApi'
import { LoadingLines } from '../../components/feedback/Skeletons'

function openActivity(activity: WeekActivity) {
  window.history.pushState(null, '', activityPath({ provider: activity.provider, providerActivityId: activity.provider_activity_id }))
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function ActivityLine({ activity }: { activity: WeekActivity }) {
  return (
    <button
      type="button"
      onClick={() => openActivity(activity)}
      className="mt-2 flex w-full items-center gap-2.5 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5 text-left transition hover:bg-[var(--oc-surface-hover)]"
    >
      <Watch className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
      <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
        <span className="truncate text-[14px] font-semibold text-[var(--oc-text)]">{activity.name}</span>
        <span className="flex flex-wrap items-center gap-x-3 text-[13px] text-[var(--oc-muted)]">
          {activity.minutes != null && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{activity.minutes} min</span>}
          {activity.average_heart_rate != null && <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5" aria-hidden="true" />{activity.average_heart_rate} bpm</span>}
          {activity.calories != null && <span>{activity.calories} kcal</span>}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
    </button>
  )
}

function WeekRow({ item, today, onOpenDone }: { item: StrengthWeekItem, today: string, onOpenDone: () => void }) {
  const look = weekLook(item, today)
  const summary = weekSummary(item)
  const open = item.status === 'completed' || !item.session_id ? onOpenDone : () => openSessionPage(item.session_id)
  return (
    <li className="border-t border-[var(--oc-border)] p-3 first:border-t-0">
      <button type="button" onClick={open} className="flex w-full items-center gap-3 text-left">
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-bold ${look.tone}`}>
          {item.status === 'completed' && <Check className="h-3.5 w-3.5" aria-hidden="true" />}{look.label}
        </span>
        <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
          <span className="truncate text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</span>
          <span className="truncate text-[13px] text-[var(--oc-muted)]">
            {dayLabel(item.date)}{item.exercises.length ? ` · ${item.exercises.length} exercices` : ''}{item.minutes ? ` · ${item.minutes} min${item.status === 'completed' ? '' : ' prévues'}` : ''}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
      </button>
      {item.activity && <ActivityLine activity={item.activity} />}
      {item.status === 'completed' && !item.activity && item.kind !== 'carte' && (
        <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Marquée faite sans sortie de la montre associée.</p>
      )}
      {summary && <div className="mt-2"><ShareSummaryButton summary={summary} /></div>}
    </li>
  )
}

export function StrengthWeek({ items, today, cardClass, title, onOpenDone }: {
  items: StrengthWeekItem[] | null
  today: string
  cardClass: string
  title: (note?: string) => ReactNode
  onOpenDone: (item: StrengthWeekItem) => void
}) {
  const done = items?.filter(item => item.status === 'completed').length ?? 0
  const note = items && items.length ? `${done} sur ${items.length} faite${done > 1 ? 's' : ''}` : undefined
  return (
    <section className={cardClass} aria-label="Renfo de la semaine">
      {title(note)}
      {items === null && <LoadingLines lines={3} label="Chargement de la semaine" />}
      {items && items.length === 0 && (
        <p className="flex items-center gap-2 text-[14px] text-[var(--oc-muted)]"><CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />Pas de renfo prévu cette semaine.</p>
      )}
      {items && items.length > 0 && (
        <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)]">
          {items.map(item => <WeekRow key={item.key} item={item} today={today} onOpenDone={() => onOpenDone(item)} />)}
        </ul>
      )}
    </section>
  )
}
