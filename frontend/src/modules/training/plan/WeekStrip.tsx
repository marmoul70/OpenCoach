/**
 * La semaine en une carte (téléphone) : un bloc par jour, coché quand tout
 * est fait, puis le temps et les séances. Toucher un jour ouvre son détail.
 */

import { Check, X } from 'lucide-react'

import { zoneColor } from '../../today/zones'

import { dayParts } from './weekDays'
import { formatMinutes, type DayLoad, type WeekTotals } from './weekLoad'

const STATE_TEXT: Record<DayLoad['state'], string> = {
  done: 'fait',
  partial: 'en partie fait',
  skipped: 'manqué',
  planned: 'à faire',
  rest: 'repos',
}

export function WeekStrip({ days, totals, status, onOpenDay }: {
  days: DayLoad[]
  totals: WeekTotals
  status: string | null
  onOpenDay: (date: string) => void
}) {
  const longest = Math.max(60, ...days.map(day => day.minutes))

  return (
    <section aria-label="La semaine en un coup d’œil" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-2.5 py-3.5">
      <ul className="grid grid-cols-7 gap-0.5">
        {days.map((day) => {
          const { weekday, number, long } = dayParts(day.date)
          const color = day.zone ? zoneColor(day.zone) : 'var(--oc-border-strong)'
          const height = Math.round(20 + day.minutes / longest * 22)
          const text = day.isToday ? 'text-[var(--oc-accent)]' : ''
          return (
            <li key={day.date}>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${long} : ${day.minutes > 0 ? `${formatMinutes(day.minutes)}, ` : ''}${STATE_TEXT[day.state]}`}
                onClick={() => onOpenDay(day.date)}
                className={`flex w-full flex-col items-center gap-1.5 rounded-[12px] py-2 transition ${day.isToday ? 'bg-[var(--oc-accent-soft)]' : 'hover:bg-[var(--oc-surface-muted)]'}`}
              >
                <span className={`text-[13px] font-medium ${text || 'text-[var(--oc-muted)]'}`}>{weekday}</span>
                <span className="flex h-[42px] items-end">
                  {day.state === 'rest' && <span className="h-1 w-3.5 rounded-full bg-[var(--oc-border-strong)]" />}
                  {(day.state === 'done' || day.state === 'skipped') && (
                    <span
                      className="flex w-5 items-center justify-center rounded-[7px] text-white"
                      style={{ height, background: day.state === 'done' ? color : 'var(--oc-neutral-mark)' }}
                    >
                      {day.state === 'done'
                        ? <Check className="h-3.5 w-3.5" strokeWidth={3.2} aria-hidden="true" />
                        : <X className="h-3.5 w-3.5" strokeWidth={3.2} aria-hidden="true" />}
                    </span>
                  )}
                  {(day.state === 'planned' || day.state === 'partial') && (
                    <span
                      className="flex w-5 items-end overflow-hidden rounded-[7px]"
                      style={{ height, boxShadow: `inset 0 0 0 2px ${color}`, background: `color-mix(in srgb, ${color} 18%, transparent)` }}
                    >
                      <span className="w-full" style={{ height: `${day.minutes > 0 ? day.doneMinutes / day.minutes * 100 : 0}%`, background: color }} />
                    </span>
                  )}
                </span>
                <span className={`text-[16px] font-bold tabular-nums ${text || 'text-[var(--oc-text)]'}`}>{number}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mx-1.5 mt-2.5">
        <WeekProgressBar totals={totals} />
        <div className="mt-2"><WeekTotalsLine totals={totals} status={status} spread /></div>
      </div>
    </section>
  )
}

export function WeekProgressBar({ totals }: { totals: WeekTotals }) {
  const share = totals.plannedMinutes > 0 ? Math.min(1, totals.doneMinutes / totals.plannedMinutes) : 0
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--oc-neutral-mark)_24%,transparent)]" aria-hidden="true">
      <div className="h-full rounded-full bg-[var(--oc-accent)]" style={{ width: `${share * 100}%` }} />
    </div>
  )
}

export function WeekTotalsLine({ totals, status, spread = false }: { totals: WeekTotals, status: string | null, spread?: boolean }) {
  return (
    <p className={`flex flex-wrap items-baseline gap-y-0.5 text-[14px] tabular-nums text-[var(--oc-muted)] ${spread ? 'justify-between gap-x-3' : 'gap-x-5'}`}>
      <span>
        <strong className="text-[16px] font-bold text-[var(--oc-text)]">{formatMinutes(totals.doneMinutes)}</strong> sur {formatMinutes(totals.plannedMinutes)}
      </span>
      <span>
        <strong className="font-bold text-[var(--oc-text)]">{totals.doneSessions} {totals.doneSessions > 1 ? 'séances' : 'séance'}</strong> sur {totals.sessions}
      </span>
      {totals.extraSessions > 0 && <span className="font-semibold text-[var(--oc-accent)]">+ {totals.extraSessions} en plus</span>}
      {(totals.plannedElevationM ?? 0) >= 100 && (
        <span>
          <strong className="font-bold text-[var(--oc-text)]">D+ {totals.plannedElevationM}&nbsp;m</strong> prévus
        </span>
      )}
      {status && <span className="font-semibold text-[var(--oc-text-secondary)]">{status}</span>}
    </p>
  )
}
