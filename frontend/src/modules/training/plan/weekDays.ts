/** Découpage de la semaine affichée : aujourd'hui, ce qui vient, ce qui est passé. */

import type { MobilityWeek } from '../../mobility/mobilityApi'
import type { PhysiologicalTestProposal } from '../../physiological-tests'
import type { TrainingWeekDay } from '../trainingWeekCalendar'
import type { TrainingSession } from '../types'

export interface SplitDays {
  today: TrainingWeekDay | null
  upcoming: TrainingWeekDay[]
  /** Jours passés où il s'est passé quelque chose (un repos passé n'est pas listé). */
  earlier: TrainingWeekDay[]
}

/** Séances d'un jour, sans la ligne « repos » du programme. */
export function daySessions(day: TrainingWeekDay): TrainingSession[] {
  return day.sessions.filter(session => session.type !== 'rest')
}

export function splitDays(days: TrainingWeekDay[], mobility: MobilityWeek | null): SplitDays {
  const at = days.findIndex(day => day.isToday)
  if (at < 0) return { today: null, upcoming: days, earlier: [] }
  return {
    today: days[at],
    upcoming: days.slice(at + 1),
    earlier: days.slice(0, at).filter(day => daySessions(day).length > 0 || mobility?.done.some(item => item.date === day.date)),
  }
}

/** Séance mise en avant aujourd'hui : la première à faire, sinon la première du jour. */
export function mainSession(sessions: TrainingSession[]): TrainingSession | null {
  return sessions.find(session => session.status === 'planned') ?? sessions[0] ?? null
}

export type SessionState = 'done' | 'planned' | 'missed' | 'cancelled'

export function sessionState(session: TrainingSession, isPast: boolean): SessionState {
  if (session.status === 'completed') return 'done'
  if (session.status === 'skipped') return isPast ? 'missed' : 'cancelled'
  return 'planned'
}

export const STATE_LABELS: Record<SessionState, string> = {
  done: 'Faite',
  planned: 'À faire',
  missed: 'Manquée',
  cancelled: 'Annulée',
}

/** Les propositions de souplesse dépendent des séances de chaque jour. */
export function sessionsVersion(days: TrainingWeekDay[]): string {
  return days
    .flatMap(day => day.sessions.map(session => `${session.id}:${day.date}:${session.type}:${session.status}`))
    .join('|')
}

export function dayParts(date: string): { weekday: string, number: number, long: string } {
  const value = new Date(`${date}T12:00:00`)
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(value).replace('.', '')
  const long = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(value)
  return {
    weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    number: value.getDate(),
    long: long.charAt(0).toUpperCase() + long.slice(1),
  }
}

export function proposalFor(session: TrainingSession, proposals: PhysiologicalTestProposal[]): PhysiologicalTestProposal | null {
  return proposals.find(item => item.target_session_id === session.id) ?? null
}
