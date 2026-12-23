/** Gammes d'échauffement, proprioception et respiration : contenu fixe, rien n'est enregistré. */

import type { MobilityRoutine } from '../mobility/mobilityApi'
import type { StrengthExercise } from '../training/sessionGuidanceApi'

export interface DrillRoutine extends MobilityRoutine {
  change_seconds: number
}

export interface BreathingExercise {
  key: string
  name: string
  focus: string
  how: string
  inhale: number
  hold: number
  exhale: number
  hold_after: number
  minutes: number
}

export interface BreathingContent {
  exercises: BreathingExercise[]
  running_tips: { title: string; text: string }[]
}

async function load<T>(url: string, error: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(error)
  return await response.json() as T
}

export function fetchDrills(): Promise<{ routines: DrillRoutine[] }> {
  return load('/api/coach/drills', 'Impossible de charger les gammes.')
}

export function fetchProprioception(): Promise<{ routines: DrillRoutine[] }> {
  return load('/api/coach/proprioception', 'Impossible de charger les séances de proprioception.')
}

/** Séance de musculation à la carte, au format du renforcement guidé. */
export interface GymSession {
  key: string
  name: string
  focus: string
  equipment: string
  minutes: number
  warmup?: StrengthExercise[]
  exercises: StrengthExercise[]
}

export function fetchGymSessions(): Promise<{ sessions: GymSession[] }> {
  return load('/api/coach/gym', 'Impossible de charger les séances de musculation.')
}

export function fetchBreathing(): Promise<BreathingContent> {
  return load('/api/coach/breathing', 'Impossible de charger les exercices de respiration.')
}
