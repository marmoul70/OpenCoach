/** Règles pures de « Créer une séance » : choix proposés, zones, mémoire de la demande. */

import type { BuilderRequest } from './strengthBuilderApi'

export const DURATIONS = [20, 30, 40, 50, 60]

export const ZONES: [string, string][] = [
  ['full', 'Corps entier'],
  ['legs', 'Jambes'],
  ['upper', 'Haut du corps'],
  ['core', 'Abdos et gainage'],
]

export const GOALS: [string, string, string][] = [
  ['runner', 'Renfo du coureur', 'Stabilité, une jambe, descentes'],
  ['strength', 'Force', 'Peu de répétitions, plus de charge'],
  ['endurance', 'Endurance musculaire', 'Beaucoup de répétitions'],
  ['power', 'Explosivité', 'Sauts et bonds, toniques'],
]

export const LEVELS: [number, string][] = [[1, 'Débutant'], [2, 'Intermédiaire'], [3, 'Confirmé']]

export const JOINT_NAMES: Record<string, string> = {
  knee: 'le genou',
  ankle: 'la cheville',
  hip: 'la hanche',
  back: 'le dos',
  shoulder: 'l’épaule',
  wrist: 'le poignet',
}

const STORAGE_KEY = 'opencoach.strengthBuilder.request'
export const DEFAULT_REQUEST: BuilderRequest = { minutes: 30, zones: ['full'], goal: 'runner', level: 2 }

/** « Corps entier » exclut les autres zones ; on garde toujours au moins une zone. */
export function toggleZone(zones: string[], key: string): string[] {
  if (key === 'full') return ['full']
  const others = zones.filter(zone => zone !== 'full')
  const next = others.includes(key) ? others.filter(zone => zone !== key) : [...others, key]
  return next.length > 0 ? next : ['full']
}

/** Dernière demande de l'appareil (bornée), sinon une séance corps entier de 30 min. */
export function loadRequest(): BuilderRequest {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<BuilderRequest> | null
    if (!stored) return DEFAULT_REQUEST
    const zones = (stored.zones ?? []).filter(zone => ZONES.some(([key]) => key === zone))
    return {
      minutes: DURATIONS.includes(Number(stored.minutes)) ? Number(stored.minutes) : DEFAULT_REQUEST.minutes,
      zones: zones.length > 0 ? zones : DEFAULT_REQUEST.zones,
      goal: GOALS.some(([key]) => key === stored.goal) ? String(stored.goal) : DEFAULT_REQUEST.goal,
      level: [1, 2, 3].includes(Number(stored.level)) ? Number(stored.level) : DEFAULT_REQUEST.level,
    }
  } catch {
    return DEFAULT_REQUEST
  }
}

export function saveRequest(request: BuilderRequest): void {
  try {
    const { minutes, zones, goal, level } = request
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ minutes, zones, goal, level }))
  } catch { /* stockage indisponible : rien de grave */ }
}

/** Clé stable d'une séance : la reprise d'une séance guidée ne vaut que pour les mêmes exercices. */
export function sessionKey(exercises: { name: string, sets: number, reps: string }[]): string {
  let hash = 0
  for (const char of exercises.map(item => `${item.name}|${item.sets}|${item.reps}`).join(';')) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0
  }
  return (hash >>> 0).toString(36)
}

/** Dose de départ d'un exercice ajouté à la main (modifiable ensuite). */
export function defaultReps(exercise: { dose: string, unilateral: boolean, pattern: string }): string {
  if (exercise.dose === 'time') return exercise.pattern === 'core_side' ? '30 s par côté' : '30 s'
  if (exercise.dose === 'distance') return '20 m'
  if (!exercise.unilateral) return '10'
  return ['squat', 'lunge', 'hinge', 'glute', 'plyo', 'calf'].includes(exercise.pattern) ? '10 par jambe' : '10 par côté'
}

/** Déplace l'élément `index` d'un cran (−1 vers le haut, +1 vers le bas). */
export function moveItem<T>(items: T[], index: number, step: -1 | 1): T[] {
  const target = index + step
  if (target < 0 || target >= items.length) return items
  const next = [...items]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** Durée estimée comme le serveur : 4 min de mise en route, puis le circuit (15 s de transition, 90 s entre deux tours). */
export function estimateMinutes(exercises: { sets: number, reps: string }[]): number {
  if (exercises.length === 0) return 4
  const effort = exercises.reduce((total, item) => {
    const match = item.reps.match(/(\d+)\s*(s|m)?\b/)
    const number = match ? Number(match[1]) : 10
    const work = match?.[2] ? number : number * 3
    const sides = /par (?:jambe|côté|bras)|de chaque/.test(item.reps) ? 2 : 1
    return total + item.sets * work * sides
  }, 0)
  const steps = exercises.reduce((total, item) => total + item.sets, 0)
  const rounds = Math.max(...exercises.map(item => item.sets))
  return Math.round(4 + (effort + (steps - rounds) * 15 + (rounds - 1) * 90) / 60)
}

// Exercices de la dernière séance proposée sur cet appareil : le coach en choisit d’autres (une seule séance : au-delà, tout finit « déjà vu » et la rotation s’essouffle).
const PROPOSED_KEY = 'opencoach.strength.proposed'
const PROPOSED_SESSIONS = 1

export function recentlyProposed(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(PROPOSED_KEY) ?? '[]') as unknown
    if (!Array.isArray(stored)) return []
    const names = stored.flatMap(item => Array.isArray(item) ? item.filter((name): name is string => typeof name === 'string') : [])
    return [...new Set(names)].slice(0, 40)
  } catch {
    return []
  }
}

export function rememberProposed(names: string[]): void {
  try {
    const stored = JSON.parse(localStorage.getItem(PROPOSED_KEY) ?? '[]') as unknown
    const before = Array.isArray(stored) ? stored.filter(Array.isArray) : []
    localStorage.setItem(PROPOSED_KEY, JSON.stringify([names, ...before].slice(0, PROPOSED_SESSIONS)))
  } catch {
    // Stockage indisponible : la séance reste proposée, sans mémoire.
  }
}

/** Graine d'une nouvelle demande : deux demandes identiques ne donnent pas la même séance. */
export function freshSeed(): number {
  return Math.floor(Math.random() * 1_000_000)
}
