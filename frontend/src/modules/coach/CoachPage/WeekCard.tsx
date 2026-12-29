/** « Cette semaine » : séances faites sur le programme, les sept jours, le temps, la consigne du coach. */

import { Check, X } from 'lucide-react'

import { openPath } from '../../widgets/openPath'
import { dayLoad, type DayLoad } from '../../training/plan/weekLoad'
import { WeekProgressBar, WeekTotalsLine } from '../../training/plan/WeekStrip'
import { useWeekProgress } from '../../training/plan/useWeekProgress'
import type { TrainingSession } from '../../training/types'
import type { CoachToday } from '../types'
import { humanizeTrainingPhaseV2 } from './utils'
import { weekOf } from './week'

const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const STATE: Record<DayLoad['state'], string> = { done: 'fait', partial: 'en partie fait', skipped: 'manqué', planned: 'à faire', rest: 'repos' }

function Day({ day, letter }: { day: DayLoad, letter: string }) {
  return (
    <li className="flex flex-1 flex-col items-center gap-1" aria-label={`${letter} : ${STATE[day.state]}`}>
      <span aria-hidden="true" className={`text-[13px] ${day.isToday ? 'font-bold text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>{letter}</span>
      <span aria-hidden="true" className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold ${
        day.state === 'done' ? 'bg-[var(--oc-accent-solid)] text-white'
          : day.state === 'skipped' ? 'border-[1.5px] border-dashed border-[var(--oc-warning)] text-[var(--oc-warning)]'
            : day.state === 'rest' ? 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'
              : day.isToday ? 'border-2 border-[var(--oc-accent)] text-[var(--oc-accent)]'
                : 'border-[1.5px] border-[var(--oc-border-strong)] text-[var(--oc-muted)]'
      }`}>
        {day.state === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} />
          : day.state === 'skipped' ? <X className="h-3.5 w-3.5" strokeWidth={3} />
            : day.state === 'rest' ? '–' : day.state === 'partial' ? '½' : '●'}
      </span>
    </li>
  )
}

export function WeekCard({ coach, sessions }: { coach: CoachToday, sessions: TrainingSession[] }) {
  const days = weekOf(coach.date)
  const ofWeek = sessions.filter(session => session.date >= days[0] && session.date <= days[6])
  const totals = useWeekProgress(days[0], ofWeek)
  const loads = days.map(day => dayLoad(day, ofWeek.filter(session => session.date === day), day === coach.date))
  const plan = coach.weeklyPlan
  const left = coach.weeklyAssessment.remainingSessionsCount

  return (
    <section aria-label="Cette semaine" className="min-w-0 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Cette semaine</h2>
        {plan && <span className="text-[13px] text-[var(--oc-muted)]">{weekLabel(plan)}</span>}
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[28px] font-extrabold tabular-nums tracking-[-0.04em] text-[var(--oc-text)]">{totals.doneSessions} sur {totals.sessions}</span>
        <span className="text-[14px] text-[var(--oc-muted)]">
          séances faites{left > 0 ? ` · ${left} à venir` : ''}{totals.extraSessions > 0 ? ` · + ${totals.extraSessions} en plus` : ''}
        </span>
      </p>
      <ul className="mt-3 flex">
        {loads.map((day, index) => <Day key={day.date} day={day} letter={LETTERS[index]} />)}
      </ul>
      <div className="mt-3.5"><WeekProgressBar totals={totals} /></div>
      <div className="mt-2"><WeekTotalsLine totals={{ ...totals, extraSessions: 0 }} status={null} spread /></div>
      {coach.weeklyAssessment.instruction && (
        <p className="mt-3 rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2.5 text-[14px] leading-[1.5] text-[var(--oc-text)]">{coach.weeklyAssessment.instruction}</p>
      )}
      <button type="button" onClick={() => openPath('/training')} className="oc-tap mt-3 text-[14px] font-semibold text-[var(--oc-accent)] hover:underline">
        Voir le plan de la semaine
      </button>
    </section>
  )
}


// Semaine allégée, d'affûtage ou de reprise : dite telle quelle, comme dans le bilan.
const WEEK_TYPE_LABEL: Partial<Record<string, string>> = {
  recovery: 'Semaine allégée',
  taper: 'Affûtage',
  return_to_training: 'Reprise',
}

function weekLabel(plan: { phase: Parameters<typeof humanizeTrainingPhaseV2>[0], phaseWeekIndex: number, weekType?: string }) {
  const special = plan.weekType ? WEEK_TYPE_LABEL[plan.weekType] : undefined
  return special ?? `${humanizeTrainingPhaseV2(plan.phase)} · sem. ${plan.phaseWeekIndex}`
}
