/** Gammes d'échauffement et respiration : contenu fixe, rien n'est enregistré. */

import type { MobilityRoutine } from '../mobility/mobilityApi'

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

export function fetchBreathing(): Promise<BreathingContent> {
  return load('/api/coach/breathing', 'Impossible de charger les exercices de respiration.')
}
