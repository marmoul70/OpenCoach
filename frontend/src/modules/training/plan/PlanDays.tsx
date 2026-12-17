/** Les jours de la semaine : lignes groupées (téléphone) ou sept colonnes (PC). */

import { Plus } from 'lucide-react'

import { MobilityRow } from '../../mobility/MobilityRow'
import type { MobilityWeek } from '../../mobility/mobilityApi'
import type { PhysiologicalTestProposal } from '../../physiological-tests'
import type { TrainingWeekDay } from '../trainingWeekCalendar'

import { SessionLine, SessionTile } from './DayItems'
import { dayParts, daySessions, proposalFor } from './weekDays'

interface DaysProps {
  days: TrainingWeekDay[]
  /** Date du jour (AAAA-MM-JJ) : un jour d'avant est passé. */
  today: string
  mobility: MobilityWeek | null
  proposals: PhysiologicalTestProposal[]
  onOpenSession: (sessionId: string) => void
  onAddSession: (date: string) => void
}

function AddButton({ date, onAdd, className }: { date: string, onAdd: (date: string) => void, className: string }) {
  return (
    <button
      type="button"
      onClick={() => onAdd(date)}
      aria-label={`Ajouter une séance le ${dayParts(date).long.toLowerCase()}`}
      title="Ajouter une séance"
      className={`flex shrink-0 items-center justify-center rounded-full transition hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-accent)] ${className}`}
    >
      <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  )
}

export function PlanDayRows({ days, today, mobility, proposals, onOpenSession, onAddSession }: DaysProps) {
  return (
    <ul className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5">
      {days.map((day) => {
        const { weekday, number, long } = dayParts(day.date)
        const sessions = daySessions(day)
        return (
          <li key={day.date} aria-label={long} className="flex gap-3 py-1.5">
            <span aria-hidden="true" className="w-9 shrink-0 pt-2 text-center text-[13px] leading-tight text-[var(--oc-muted)]">
              {weekday}
              <span className="block text-[17px] font-bold tabular-nums text-[var(--oc-text)]">{number}</span>
            </span>
            <div className="min-w-0 flex-1">
              {sessions.map(session => (
                <SessionLine
                  key={session.id}
                  session={session}
                  proposal={proposalFor(session, proposals)}
                  isPast={day.date < today}
                  onOpen={() => onOpenSession(session.id)}
                />
              ))}
              {sessions.length === 0 && (
                <div className="flex min-h-[52px] items-center justify-between gap-2">
                  <span className="text-[16px] text-[var(--oc-muted)]">Repos</span>
                  <AddButton date={day.date} onAdd={onAddSession} className="h-11 w-11 text-[var(--oc-accent)]" />
                </div>
              )}
              <MobilityRow week={mobility} date={day.date} variant="line" />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function PlanDayColumns({ days, today, mobility, proposals, onOpenSession, onAddSession, emptyLabel = 'Repos' }: DaysProps & { emptyLabel?: string }) {
  return (
    <ul className="grid grid-cols-7 items-start gap-2.5">
      {days.map((day) => {
        const { weekday, number, long } = dayParts(day.date)
        const sessions = daySessions(day)
        return (
          <li key={day.date} aria-label={long} className="min-w-0 space-y-2">
            <div className="flex h-9 items-center justify-between pl-1">
              <span aria-hidden="true" className={`text-[14px] font-semibold ${day.isToday ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
                {weekday}{' '}
                <span className={`text-[18px] font-extrabold tabular-nums ${day.isToday ? '' : 'text-[var(--oc-text)]'}`}>{number}</span>
              </span>
              <AddButton date={day.date} onAdd={onAddSession} className="h-8 w-8 text-[var(--oc-muted)]" />
            </div>
            {sessions.map(session => (
              <SessionTile
                key={session.id}
                session={session}
                proposal={proposalFor(session, proposals)}
                isToday={day.isToday}
                isPast={day.date < today}
                onOpen={() => onOpenSession(session.id)}
              />
            ))}
            {sessions.length === 0 && (
              <p className={`min-h-[60px] rounded-[14px] border border-dashed p-3 text-[15px] text-[var(--oc-muted)] ${day.isToday ? 'border-[var(--oc-accent)]' : 'border-[var(--oc-border-strong)]'}`}>{emptyLabel}</p>
            )}
            <MobilityRow week={mobility} date={day.date} variant="column" />
          </li>
        )
      })}
    </ul>
  )
}
