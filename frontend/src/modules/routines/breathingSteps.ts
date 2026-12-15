/** Déroulé d'un exercice de respiration : phase en cours à un instant donné. */

import type { BreathingExercise } from './routinesApi'

export type BreathPhase = 'inhale' | 'hold' | 'exhale' | 'holdAfter'

export const PHASE_LABELS: Record<BreathPhase, string> = {
  inhale: 'Inspire',
  hold: 'Garde l’air',
  exhale: 'Expire',
  holdAfter: 'Poumons vides',
}

export interface BreathMoment {
  phase: BreathPhase
  /** Secondes restantes dans la phase (arrondi au-dessus). */
  left: number
  /** 0 = poumons vides, 1 = poumons pleins : taille du cercle. */
  fill: number
  cycle: number
  finished: boolean
}

export function cycleSeconds(exercise: BreathingExercise): number {
  return exercise.inhale + exercise.hold + exercise.exhale + exercise.hold_after
}

/** Nombre de cycles complets dans la durée prévue. */
export function totalCycles(exercise: BreathingExercise): number {
  return Math.max(1, Math.round((exercise.minutes * 60) / cycleSeconds(exercise)))
}

export function breathAt(exercise: BreathingExercise, seconds: number): BreathMoment {
  const length = cycleSeconds(exercise)
  const cycles = totalCycles(exercise)
  if (seconds >= cycles * length) {
    return { phase: 'holdAfter', left: 0, fill: 0, cycle: cycles, finished: true }
  }
  const cycle = Math.floor(seconds / length) + 1
  let at = seconds % length
  const phases: [BreathPhase, number][] = [
    ['inhale', exercise.inhale], ['hold', exercise.hold], ['exhale', exercise.exhale], ['holdAfter', exercise.hold_after],
  ]
  for (const [phase, duration] of phases) {
    if (duration <= 0) continue
    if (at < duration) {
      const share = at / duration
      const fill = phase === 'inhale' ? share : phase === 'exhale' ? 1 - share : phase === 'hold' ? 1 : 0
      return { phase, left: Math.ceil(duration - at), fill, cycle, finished: false }
    }
    at -= duration
  }
  return { phase: 'holdAfter', left: 0, fill: 0, cycle, finished: false }
}
