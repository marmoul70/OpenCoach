/** Déroulé d'un renforcement guidé : étapes, chronos et reprise. */

import type { StrengthExercise } from '../sessionGuidanceApi'


export const REST_SECONDS = 75

/** Rythme de la séance : récupération du renforcement ou simple changement de position. */
export interface GuidedPace {
  restSeconds: number
  /** Souplesse : une pause après chaque étirement (côtés compris), puis le chrono repart seul. */
  flowing: boolean
  /** Textes propres à un rythme (gammes : retour en marchant). */
  restLabel?: string
  readyLabel?: string
  doneText?: string
}

export const STRENGTH_PACE: GuidedPace = { restSeconds: REST_SECONDS, flowing: false }

const MAX_AGE_MS = 6 * 3600 * 1000

export interface GuidedStep {
  exercise: number
  set: number
  /** Durée à tenir ; null = des répétitions, sans chrono. */
  seconds: number | null
  /** Exercice chronométré d'un côté puis de l'autre. */
  side: 1 | 2 | null
  /** Récupération après l'étape. */
  restAfter: boolean
}

/** `endsAt` (horloge réelle) : le chrono reste juste si l'écran s'éteint. */
export interface GuidedState {
  index: number
  phase: 'work' | 'rest' | 'done'
  endsAt: number | null
}

export const START: GuidedState = { index: 0, phase: 'work', endsAt: null }


export function buildSteps(exercises: StrengthExercise[]): GuidedStep[] {
  const steps: GuidedStep[] = []
  exercises.forEach((exercise, position) => {
    const timed = /^(\d+)\s*s\b/.exec(exercise.reps)
    const seconds = timed ? Number(timed[1]) : null
    const sides: (1 | 2 | null)[] = seconds !== null && / par /.test(exercise.reps) ? [1, 2] : [null]
    for (let set = 1; set <= exercise.sets; set += 1) {
      for (const side of sides) steps.push({ exercise: position, set, seconds, side, restAfter: side !== 1 })
    }
  })
  return steps
}

/** Étape terminée : récupération, autre côté, ou fin de la séance. */
export function completeStep(state: GuidedState, steps: GuidedStep[], now: number, pace = STRENGTH_PACE): GuidedState {
  if (state.index >= steps.length - 1) return { index: state.index, phase: 'done', endsAt: null }
  if (steps[state.index].restAfter || pace.flowing) {
    return { index: state.index, phase: 'rest', endsAt: now + pace.restSeconds * 1000 }
  }
  return goTo(state.index + 1)
}

/** Après la pause : l'étape suivante, chrono lancé si la séance s'enchaîne. */
export function afterRest(state: GuidedState, steps: GuidedStep[], now: number, pace = STRENGTH_PACE): GuidedState {
  const next = goTo(state.index + 1)
  const seconds = steps[next.index].seconds
  return pace.flowing && seconds !== null ? { ...next, endsAt: now + seconds * 1000 } : next
}

export function goTo(index: number): GuidedState {
  return { index, phase: 'work', endsAt: null }
}

/** Fait avancer un chrono arrivé à zéro ; même objet si rien ne change. */
export function tick(state: GuidedState, steps: GuidedStep[], now: number, pace = STRENGTH_PACE): GuidedState {
  if (state.endsAt === null || now < state.endsAt) return state
  // Séance qui s'enchaîne : repartir de maintenant, sinon un retour sur
  // l'application après une absence sauterait tous les étirements.
  const from = pace.flowing ? now : state.endsAt
  return state.phase === 'rest' ? afterRest(state, steps, from, pace) : completeStep(state, steps, from, pace)
}

/** Première étape de l'exercice suivant, ou null au dernier. */
export function nextExercise(index: number, steps: GuidedStep[]): number | null {
  const found = steps.findIndex(step => step.exercise > steps[index].exercise)
  return found < 0 ? null : found
}


// --- Reprise après une fermeture --------------------------------------

const KEY = 'opencoach.guided-strength'

/** L'empreinte évite de reprendre au mauvais endroit si la séance a changé. */
function fingerprint(exercises: StrengthExercise[]): string {
  return exercises.map(item => `${item.name}|${item.sets}|${item.reps}`).join(';')
}

export function saveProgress(sessionId: string, exercises: StrengthExercise[], state: GuidedState): void {
  try {
    if (state.phase === 'done') window.localStorage.removeItem(KEY)
    else window.localStorage.setItem(KEY, JSON.stringify({ sessionId, plan: fingerprint(exercises), state, savedAt: Date.now() }))
  } catch {
    // Stockage indisponible : la séance continue, sans reprise possible.
  }
}

export function loadProgress(sessionId: string, exercises: StrengthExercise[]): GuidedState | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null')
    if (
      saved?.sessionId !== sessionId
      || saved.plan !== fingerprint(exercises)
      || Date.now() - saved.savedAt > MAX_AGE_MS
      || (saved.state.index === 0 && saved.state.phase === 'work')
    ) return null
    return saved.state as GuidedState
  } catch {
    return null
  }
}
