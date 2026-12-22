import type { DailyCheckInState, PlannedSession, TodaySession } from '../../../core/checkin'

/**
 * Séances encore à faire : celles du ressenti s'il est noté, sinon celles du
 * jour (avant le ressenti, le serveur ne renvoie pas d'état).
 */
export function sessionsToDo(state: DailyCheckInState | null, today: readonly TodaySession[]): PlannedSession[] {
  return state ? state.planned_sessions : today.filter(session => !session.done)
}
