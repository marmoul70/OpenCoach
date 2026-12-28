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

export function approachHint(plan: WorkoutPlan): string {
  if (plan.warmup_needed_minutes) return 'Plus long que ton échauffement : vois plus bas.'
  if (plan.approach_detour) return 'À ton allure d’échauffement, avec un petit détour pour arriver juste avant la fin de l’échauffement.'
  return 'À ton allure d’échauffement : c’est ton échauffement.'
}

export function backHint(plan: WorkoutPlan): string {
  if (plan.back_detour) return 'Par un autre chemin, avec un détour pour la fin de séance.'
  if (plan.approach_detour) return 'Par le chemin direct, jusqu’au point de départ.'
  return 'Par le même chemin, jusqu’au point de départ.'
}

/** Ce que fait « Valider la séance et le parcours », en une phrase. */
export function validateNote(warmupMinutes: number | null): string {
  const warmup = warmupMinutes ? `l’échauffement passe à ${warmupMinutes} min, ` : ''
  return `En une fois : ${warmup}le parcours est enregistré et associé à ta séance, et part dans COROS avec elle (tout de suite si ta montre a déjà la séance, sinon la veille à 20 h).`
}
