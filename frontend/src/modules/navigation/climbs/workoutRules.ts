/** Textes du déroulé d'une séance sur une côte (règles pures). */

import type { WorkoutPlan } from './climbApi'

/** « 45 min », « 1 h 35 ». */
export function durationText(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

/** Dépassement du temps prévu, dit franchement au-delà de 5 min. */
export function overtime(plan: WorkoutPlan): string | null {
  if (!plan.planned_seconds) return null
  const gap = plan.total_seconds - plan.planned_seconds
  if (gap <= 300) return null
  return `${durationText(gap)} de plus que prévu, à cause des trajets.`
}
