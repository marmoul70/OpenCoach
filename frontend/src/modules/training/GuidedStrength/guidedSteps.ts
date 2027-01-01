/** Déroulé d'un renforcement guidé : étapes, chronos et reprise. */

import type { StrengthExercise } from '../sessionGuidanceApi'


/** Renfo en circuit : 15 s pour changer d'exercice, 90 s de pause après chaque tour. */
export const TRANSITION_SECONDS = 15
export const ROUND_REST_SECONDS = 90

/** Rythme de la séance : récupération du renforcement ou simple changement de position. */
export interface GuidedPace {
  restSeconds: number
  /** Souplesse : une pause après chaque étirement (côtés compris), puis le chrono repart seul. */
  flowing: boolean
  /** Textes propres à un rythme (gammes : retour en marchant). */
  restLabel?: string
  readyLabel?: string
  doneText?: string
  /** Bouton d'une étape à répétitions quand il n'y a qu'une série. */
  stepDoneLabel?: string
  /** Circuit (HIIT) : un tour = chaque exercice une fois, puis le tour suivant. */
  circuit?: boolean
  /** Pause entre deux tours d'un circuit (sinon `restSeconds`). */
  roundRestSeconds?: number
  /** Résumé et image à partager en fin de séance, même si elle s'enchaîne. */
  summary?: boolean
}

/**
 * Renfo et musculation en circuit (demande de l'athlète, comme les applications de circuit) :
 * chaque exercice une fois, une transition courte, puis le tour suivant après une vraie pause.
 */
export const STRENGTH_PACE: GuidedPace = {
  restSeconds: TRANSITION_SECONDS,
  roundRestSeconds: ROUND_REST_SECONDS,
  flowing: false,
  circuit: true,
  restLabel: 'Transition',
}

/** Échauffement enchaîné : 10 s pour passer à l'exercice suivant. */
export const WARMUP_PACE: GuidedPace = {
  restSeconds: 10,
  flowing: true,
  restLabel: 'Enchaîne',
  readyLabel: 'C’est parti',
  stepDoneLabel: 'C’est fait',
}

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
  /** Étapes faites (une étape passée n'y est pas). */
  done?: number[]
  /** Début et fin réels de la séance, pour le résumé. */
  startedAt?: number
  finishedAt?: number
}

export const START: GuidedState = { index: 0, phase: 'work', endsAt: null }

/** Même séance, autre étape : garde les étapes faites et l'heure de début. */
function move(state: GuidedState, next: Pick<GuidedState, 'index' | 'phase' | 'endsAt'>, now?: number): GuidedState {
  return {
    ...state,
    ...next,
    finishedAt: next.phase === 'done' ? state.finishedAt ?? now ?? Date.now() : undefined,
  }
}


export function buildSteps(exercises: StrengthExercise[], circuit = false): GuidedStep[] {
  const setsOf = (exercise: StrengthExercise, position: number, set: number): GuidedStep[] => {
    const timed = /^(\d+)\s*s\b/.exec(exercise.reps)
    const seconds = timed ? Number(timed[1]) : null
    const sides: (1 | 2 | null)[] = seconds !== null && / par /.test(exercise.reps) ? [1, 2] : [null]
    return sides.map(side => ({ exercise: position, set, seconds, side, restAfter: side !== 1 }))
  }
  if (circuit) {
    const rounds = Math.max(0, ...exercises.map(exercise => exercise.sets))
    const steps: GuidedStep[] = []
    for (let set = 1; set <= rounds; set += 1) {
      exercises.forEach((exercise, position) => { if (set <= exercise.sets) steps.push(...setsOf(exercise, position, set)) })
    }
    return steps
  }
  return exercises.flatMap((exercise, position) =>
    Array.from({ length: exercise.sets }, (_, index) => setsOf(exercise, position, index + 1)).flat())
}

/** Pause après l'étape : plus longue à la fin d'un tour de circuit. */
export function restAfter(index: number, steps: GuidedStep[], pace: GuidedPace): number {
  const next = steps[index + 1]
  return pace.circuit && pace.roundRestSeconds !== undefined && next && next.set > steps[index].set
    ? pace.roundRestSeconds
    : pace.restSeconds
}

/** Fin d'un tour de circuit (la pause qui suit est celle entre deux tours). */
export function endsRound(index: number, steps: GuidedStep[]): boolean {
  const next = steps[index + 1]
  return next !== undefined && next.set > steps[index].set && next.exercise <= steps[index].exercise
}

/** Étape terminée : récupération, autre côté, ou fin de la séance. */
export function completeStep(state: GuidedState, steps: GuidedStep[], now: number, pace = STRENGTH_PACE): GuidedState {
  const done = { ...state, done: [...new Set([...(state.done ?? []), state.index])] }
  if (state.index >= steps.length - 1) return move(done, { index: state.index, phase: 'done', endsAt: null }, now)
  if (steps[state.index].restAfter || pace.flowing) {
    const rest = restAfter(state.index, steps, pace)
    // Sans pause (EMOM) : l'étape suivante démarre tout de suite.
    if (rest <= 0) return afterRest(done, steps, now, pace)
    return move(done, { index: state.index, phase: 'rest', endsAt: now + rest * 1000 })
  }
  return goTo(done, state.index + 1)
}

/** Après la pause : l'étape suivante, chrono lancé si la séance s'enchaîne. */
export function afterRest(state: GuidedState, steps: GuidedStep[], now: number, pace = STRENGTH_PACE): GuidedState {
  const next = goTo(state, state.index + 1)
  const seconds = steps[next.index].seconds
  return pace.flowing && seconds !== null ? { ...next, endsAt: now + seconds * 1000 } : next
}

export function goTo(state: GuidedState, index: number): GuidedState {
  return move(state, { index, phase: 'work', endsAt: null })
}

/** Fin de la séance demandée par l'athlète (dernier exercice passé). */
export function finish(state: GuidedState, now: number): GuidedState {
  return move(state, { index: state.index, phase: 'done', endsAt: null }, now)
}

/** Fait avancer un chrono arrivé à zéro ; même objet si rien ne change. */
export function tick(state: GuidedState, steps: GuidedStep[], now: number, pace = STRENGTH_PACE): GuidedState {
  if (state.endsAt === null || now < state.endsAt) return state
  // Séance qui s'enchaîne : repartir de maintenant, sinon un retour sur
  // l'application après une absence sauterait tous les étirements.
  const from = pace.flowing ? now : state.endsAt
  return state.phase === 'rest' ? afterRest(state, steps, from, pace) : completeStep(state, steps, from, pace)
}

/** Séries de la séance : chaque série compte une fois, même faite côté par côté. */
export function seriesCount(steps: GuidedStep[]): number {
  return steps.filter(step => step.side !== 2).length
}

/** Rang (à partir de 1) de la série de l'étape dans toute la séance. */
export function seriesNumber(index: number, steps: GuidedStep[]): number {
  return steps.slice(0, index + 1).filter(step => step.side !== 2).length
}

/** Séries faites de chaque exercice (une série côté par côté compte quand le deuxième côté est fait). */
export function doneSetsByExercise(state: GuidedState, steps: GuidedStep[], exerciseCount: number): number[] {
  const counts = Array.from({ length: exerciseCount }, () => 0)
  for (const index of state.done ?? []) {
    const step = steps[index]
    if (step && step.side !== 1) counts[step.exercise] += 1
  }
  return counts
}

/** Première étape de l'exercice suivant (en circuit : le suivant du tour), ou null au dernier. */
export function nextExercise(index: number, steps: GuidedStep[], circuit = false): number | null {
  const current = steps[index]
  const found = circuit
    // Circuit : l'exercice suivant du tour (ou le premier du tour suivant), sans refaire l'autre côté.
    ? steps.findIndex((step, position) => position > index && (step.exercise !== current.exercise || step.set !== current.set))
    : steps.findIndex(step => step.exercise > current.exercise)
  return found < 0 ? null : found
}


// --- Reprise après une fermeture --------------------------------------

// v2 : séance en circuit, une séance commencée avant ne se reprend pas au mauvais endroit.
const KEY = 'opencoach.guided-strength.v2'

/** L'empreinte évite de reprendre au mauvais endroit si la séance a changé. */
function fingerprint(exercises: StrengthExercise[]): string {
  return exercises.map(item => `${item.name}|${item.sets}|${item.reps}`).join(';')
}

export function saveProgress(sessionId: string, exercises: StrengthExercise[], state: GuidedState): void {
  try {
    if (state.phase === 'done') {
      window.localStorage.removeItem(KEY)
      saveFinished(sessionId, exercises, state)
    }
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
      || (saved.state.index === 0 && saved.state.phase === 'work' && !saved.state.done?.length)
    ) return null
    return saved.state as GuidedState
  } catch {
    return null
  }
}


// --- Séances terminées : le résumé reste lisible sur la page de la séance ---

const FINISHED_KEY = 'opencoach.guided-finished'
const MAX_FINISHED = 12

type Finished = Record<string, { plan: string; state: GuidedState; savedAt: number }>

function readFinished(): Finished {
  try {
    return JSON.parse(window.localStorage.getItem(FINISHED_KEY) ?? '{}') as Finished
  } catch {
    return {}
  }
}

/** Garde les séries faites d'une séance terminée (les plus récentes seulement). */
export function saveFinished(sessionId: string, exercises: StrengthExercise[], state: GuidedState): void {
  try {
    const all = { ...readFinished(), [sessionId]: { plan: fingerprint(exercises), state, savedAt: Date.now() } }
    const kept = Object.entries(all).sort((a, b) => b[1].savedAt - a[1].savedAt).slice(0, MAX_FINISHED)
    window.localStorage.setItem(FINISHED_KEY, JSON.stringify(Object.fromEntries(kept)))
  } catch {
    // Stockage indisponible : le résumé reprendra la séance prévue.
  }
}

/** Séance terminée avec la séance guidée sur cet appareil, sinon null. */
export function loadFinished(sessionId: string, exercises: StrengthExercise[]): GuidedState | null {
  const saved = readFinished()[sessionId]
  return saved && saved.plan === fingerprint(exercises) ? saved.state : null
}

/** Séance faite sans la séance guidée : toutes les séries prévues comptées. */
export function allDone(steps: GuidedStep[]): GuidedState {
  return { index: Math.max(0, steps.length - 1), phase: 'done', endsAt: null, done: steps.map((_, index) => index) }
}
