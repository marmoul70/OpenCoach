/**
 * La semaine en une carte (téléphone) : un bloc par jour, coché quand tout
 * est fait, puis le temps et les séances. Toucher un jour ouvre son détail.
 */

import { Check, X } from 'lucide-react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { zoneColor } from '../../today/zones'

import { dayParts } from './weekDays'
import { extraText, formatMinutes, programmeMinutes, type DayLoad, type WeekTotals } from './weekLoad'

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
    <section aria-label="La semaine en un coup d’œil" className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] px-2.5 py-4 text-white ring-1 ring-white/5">
      <NightWatermark motif="track" />
      <ul className="grid grid-cols-7 gap-0.5">
        {days.map((day) => {
          const { weekday, number, long } = dayParts(day.date)
          const color = day.zone ? zoneColor(day.zone) : 'rgba(255, 255, 255, 0.35)'
          const height = Math.round(20 + day.minutes / longest * 22)
          const text = day.isToday ? 'text-[var(--oc-night-accent)]' : ''
          return (
            <li key={day.date}>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${long} : ${day.minutes > 0 ? `${formatMinutes(day.minutes)}, ` : ''}${STATE_TEXT[day.state]}`}
                onClick={() => onOpenDay(day.date)}
                className={`flex w-full flex-col items-center gap-1.5 rounded-[12px] py-2 transition ${day.isToday ? 'bg-white/10' : 'hover:bg-white/5'}`}
              >
                <span className={`text-[13px] font-medium ${text || 'text-[var(--oc-night-text-4)]'}`}>{weekday}</span>
                <span className="flex h-[42px] items-end">
                  {day.state === 'rest' && <span className="h-1 w-3.5 rounded-full bg-white/25" />}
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
                <span className={`text-[16px] font-bold tabular-nums ${text || 'text-white'}`}>{number}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mx-1.5 mt-2.5">
        <WeekProgressBar totals={totals} night />
        <div className="mt-2"><WeekTotalsLine totals={totals} status={status} spread night /></div>
      </div>
    </section>
  )
}

/** Programme (cobalt, sur la piste du temps prévu), puis le temps en plus, à part et plus pâle. */
export function WeekProgressBar({ totals, night = false }: { totals: WeekTotals, night?: boolean }) {
  const done = programmeMinutes(totals)
  const planned = Math.max(totals.plannedMinutes, done)
  const extra = Math.max(0, totals.extraMinutes)
  const accent = night ? 'var(--oc-night-accent)' : 'var(--oc-accent)'
  return (
    <div className="flex h-2 gap-1" aria-hidden="true">
      {(planned > 0 || extra === 0) && (
        <div className={`h-full min-w-[30%] overflow-hidden rounded-full ${night ? 'bg-white/15' : 'bg-[color-mix(in_srgb,var(--oc-neutral-mark)_24%,transparent)]'}`} style={{ flex: `${Math.max(planned, 1)} 1 0%` }}>
          <div className="h-full rounded-full" style={{ width: `${planned > 0 ? done / planned * 100 : 0}%`, background: accent }} />
        </div>
      )}
      {extra > 0 && <div className="h-full min-w-2 rounded-full" style={{ flex: `${extra} 1 0%`, background: `color-mix(in srgb, ${accent} 42%, transparent)` }} />}
    </div>
  )
}

export function WeekTotalsLine({ totals, status, spread = false, night = false }: { totals: WeekTotals, status: string | null, spread?: boolean, night?: boolean }) {
  // Sur la carte foncée du Plan : textes clairs.
  const strong = night ? 'text-white' : 'text-[var(--oc-text)]'
  return (
    <p className={`flex flex-wrap items-baseline gap-y-0.5 text-[14px] tabular-nums ${night ? 'text-[var(--oc-night-text-4)]' : 'text-[var(--oc-muted)]'} ${spread ? 'justify-between gap-x-3' : 'gap-x-5'}`}>
      <span>
        <strong className={`text-[16px] font-bold ${strong}`}>{formatMinutes(programmeMinutes(totals))}</strong> sur {formatMinutes(totals.plannedMinutes)}
      </span>
      <span>
        <strong className={`font-bold ${strong}`}>{totals.doneSessions} {totals.doneSessions > 1 ? 'séances' : 'séance'}</strong> sur {totals.sessions}
      </span>
      {totals.extraSessions > 0 && <span className={`font-semibold ${night ? 'text-[var(--oc-night-accent)]' : 'text-[var(--oc-accent)]'}`}>{extraText(totals)}</span>}
      {(totals.plannedElevationM ?? 0) >= 100 && (
        <span>
          <strong className={`font-bold ${strong}`}>D+ {totals.plannedElevationM}&nbsp;m</strong> prévus
        </span>
      )}
      {status && <span className={`font-semibold ${night ? 'text-[var(--oc-night-text-2)]' : 'text-[var(--oc-text-secondary)]'}`}>{status}</span>}
    </p>
  )
}
