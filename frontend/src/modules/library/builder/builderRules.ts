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
