/**
 * « Premier réglage » : règles pures du parcours guidé d'un nouvel athlète.
 * Les estimations (FC max, seuils, zones, VMA) viennent du serveur
 * (`GET /api/profile/estimates`) ; ici, on assemble le profil à enregistrer.
 */

import type { AthleteProfile, AthleteTraining } from '../../core/profile'
import { levelForMinutes, toleranceForLevel, type Level, type Tolerance } from '../profile/sport/levels'

export type SetupStep = 'you' | 'heart' | 'pace' | 'week' | 'goal'
export const SETUP_STEPS: SetupStep[] = ['you', 'heart', 'pace', 'week', 'goal']

/** Distances proposées pour la course à préparer (« other » = distance saisie). */
export const TARGET_DISTANCES = [
  { value: '5', label: '5 km', km: 5 },
  { value: '10', label: '10 km', km: 10 },
  { value: 'half', label: 'Semi', km: 21.0975 },
  { value: 'marathon', label: 'Marathon', km: 42.195 },
  { value: 'other', label: 'Autre', km: 0 },
] as const

export type GoalMode = 'race' | 'goal'

export const RACE_DISTANCES = [
  { value: '5', label: '5 km', km: 5 },
  { value: '10', label: '10 km', km: 10 },
  { value: 'half', label: 'Semi-marathon', km: 21.0975 },
  { value: 'marathon', label: 'Marathon', km: 42.195 },
] as const

export type PaceMode = 'vma' | 'race' | 'unknown'

export interface SetupDraft {
  birthDate: string
  gender: NonNullable<AthleteProfile['identity']['gender']>
  weight: string
  disciplines: AthleteTraining['sportDisciplines']
  /** null : proposé d'après le temps de course, tant que l'athlète n'a pas choisi. */
  experience: Level | null
  tolerance: Tolerance | null
  maxHr: string
  maxHrKnown: boolean
  restHr: string
  paceMode: PaceMode
  vma: string
  raceDistance: (typeof RACE_DISTANCES)[number]['value']
  raceHours: string
  raceMinutes: string
  raceSeconds: string
  sessions: string
  hours: string
  days: number[]
  goalMode: GoalMode
  goal: string | null
  targetName: string
  targetDate: string
  targetDistance: (typeof TARGET_DISTANCES)[number]['value']
  targetKm: string
  targetTrail: boolean
  targetElevation: string
}

export interface HeartEstimate {
  max_heart_rate: number
  max_estimated: boolean
  threshold_heart_rate_1: number
  threshold_heart_rate_2: number
  zones: Record<'z1' | 'z2' | 'z3' | 'z4' | 'z5', number>
}

export interface Estimates {
  heart: HeartEstimate | null
  vma: number | null
}

export const number = (value: string): number | undefined => {
  const parsed = Number(value.replace(',', '.').trim())
  return value.trim() && Number.isFinite(parsed) ? parsed : undefined
}

const text = (value: number | undefined) => (value == null ? '' : String(value).replace('.', ','))

export function draftFrom(profile: AthleteProfile): SetupDraft {
  const { identity, body, physiology, training } = profile
  return {
    birthDate: identity.birthDate ?? '',
    gender: identity.gender ?? 'unspecified',
    weight: text(body.weightKg),
    disciplines: training.sportDisciplines?.length ? training.sportDisciplines : ['road_running'],
    // Semaine déjà renseignée : ses réglages sont les siens.
    experience: training.weeklyDurationMinutes != null ? training.experience ?? null : null,
    tolerance: training.weeklyDurationMinutes != null ? training.fatigueTolerance ?? null : null,
    maxHr: text(physiology.maxHeartRate),
    maxHrKnown: physiology.maxHeartRate != null,
    restHr: text(physiology.restingHeartRate),
    paceMode: physiology.vma != null ? 'vma' : 'race',
    vma: text(physiology.vma),
    raceDistance: '10',
    raceHours: '',
    raceMinutes: '',
    raceSeconds: '',
    sessions: text(training.weeklySessions ?? 3),
    hours: training.weeklyDurationMinutes != null ? text(Math.round(training.weeklyDurationMinutes / 6) / 10) : '',
    days: training.availableDays?.length ? training.availableDays : [1, 3, 5, 6],
    goalMode: 'goal',
    goal: null,
    targetName: '',
    targetDate: '',
    targetDistance: '10',
    targetKm: '',
    targetTrail: false,
    targetElevation: '',
  }
}

/** Niveau choisi, sinon celui que le temps de course suggère. */
export function draftLevel(draft: SetupDraft): Level {
  return draft.experience ?? levelForMinutes((number(draft.hours) ?? 0) * 60)
}

export function draftTolerance(draft: SetupDraft): Tolerance {
  return draft.tolerance ?? toleranceForLevel(draftLevel(draft))
}

/** Distance de la course à préparer, en km (null si invalide). */
export function targetKm(draft: SetupDraft): number | null {
  if (draft.targetDistance !== 'other') return TARGET_DISTANCES.find(item => item.value === draft.targetDistance)?.km ?? null
  const km = number(draft.targetKm)
  return km != null && km > 0 && km <= 400 ? km : null
}

function isoDay(day: Date): string {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** Âge en années pleines à une date donnée (date de naissance « AAAA-MM-JJ »). */
export function ageOn(birthDate: string, today: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  let age = today.getFullYear() - year
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1
  return age >= 10 && age <= 100 ? age : null
}

export function raceSeconds(draft: SetupDraft): number | null {
  const total = (number(draft.raceHours) ?? 0) * 3600 + (number(draft.raceMinutes) ?? 0) * 60 + (number(draft.raceSeconds) ?? 0)
  return total > 0 ? Math.round(total) : null
}

export function raceKm(draft: SetupDraft): number {
  return RACE_DISTANCES.find(item => item.value === draft.raceDistance)?.km ?? 10
}

/** Ce qui manque pour passer à l'étape suivante, ou null. */
export function blocker(step: SetupStep, draft: SetupDraft, estimates: Estimates, today: Date): string | null {
  if (step === 'you') {
    if (ageOn(draft.birthDate, today) == null) return 'Indique ta date de naissance.'
    if (!draft.disciplines.length) return 'Choisis route, trail, ou les deux.'
  }
  if (step === 'heart') {
    if (draft.maxHrKnown) {
      const max = number(draft.maxHr)
      if (max == null || max < 120 || max > 230) return 'Ta FC max doit être entre 120 et 230 bpm.'
    }
    const rest = number(draft.restHr)
    if (draft.restHr.trim() && (rest == null || rest < 30 || rest > 100)) return 'Ta FC de repos doit être entre 30 et 100 bpm.'
    if (!estimates.heart) return 'Impossible d’estimer tes zones avec ces valeurs.'
  }
  if (step === 'pace') {
    if (draft.paceMode === 'vma') {
      const vma = number(draft.vma)
      if (vma == null || vma < 8 || vma > 26) return 'Ta VMA doit être entre 8 et 26 km/h.'
    }
    if (draft.paceMode === 'race' && estimates.vma == null) return 'Indique un temps plausible pour cette distance.'
  }
  if (step === 'week') {
    const sessions = number(draft.sessions)
    if (sessions == null || sessions < 1 || sessions > 7) return 'Entre 1 et 7 séances par semaine.'
    if (draft.days.length < sessions) return `Choisis au moins ${sessions} jours.`
    const hours = number(draft.hours)
    if (draft.hours.trim() && (hours == null || hours <= 0 || hours > 25)) return 'Temps par semaine : entre 0,5 et 25 h.'
  }
  if (step === 'goal') {
    if (draft.goalMode === 'goal') return draft.goal ? null : 'Choisis un objectif, ou indique ta course.'
    if (!draft.targetName.trim()) return 'Donne un nom à ta course.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.targetDate) || draft.targetDate <= isoDay(today)) return 'Choisis une date à venir.'
    if (targetKm(draft) == null) return 'Indique la distance de ta course.'
    const gain = number(draft.targetElevation)
    if (draft.targetElevation.trim() && (gain == null || gain < 0 || gain > 30000)) return 'Dénivelé : entre 0 et 30 000 m.'
  }
  return null
}

/** VMA retenue : saisie, déduite de la course, ou rien (test de terrain proposé). */
export function chosenVma(draft: SetupDraft, estimates: Estimates): number | undefined {
  if (draft.paceMode === 'vma') return number(draft.vma)
  if (draft.paceMode === 'race') return estimates.vma ?? undefined
  return undefined
}

export function applyDraft(current: AthleteProfile, draft: SetupDraft, estimates: Estimates): AthleteProfile {
  const heart = estimates.heart
  const hours = number(draft.hours)
  const vma = chosenVma(draft, estimates)
  return {
    ...current,
    identity: { ...current.identity, birthDate: draft.birthDate, gender: draft.gender },
    body: { ...current.body, weightKg: number(draft.weight) ?? current.body.weightKg },
    physiology: {
      ...current.physiology,
      maxHeartRate: heart?.max_heart_rate ?? current.physiology.maxHeartRate,
      restingHeartRate: number(draft.restHr) ?? current.physiology.restingHeartRate,
      vma: vma ?? current.physiology.vma,
      thresholdHeartRate1: heart?.threshold_heart_rate_1 ?? current.physiology.thresholdHeartRate1,
      thresholdHeartRate2: heart?.threshold_heart_rate_2 ?? current.physiology.thresholdHeartRate2,
      heartRateZones: heart
        ? Object.fromEntries(Object.entries(heart.zones).map(([key, max]) => [key, { maxBpm: max }]))
        : current.physiology.heartRateZones,
    },
    training: {
      ...current.training,
      weeklySessions: number(draft.sessions),
      weeklyDurationMinutes: hours == null ? current.training.weeklyDurationMinutes : Math.round(hours * 60),
      availableDays: [...draft.days].sort((a, b) => a - b),
      experience: draftLevel(draft),
      fatigueTolerance: draftTolerance(draft),
      sportDisciplines: draft.disciplines,
    },
  }
}

export function estimateQuery(draft: SetupDraft, today: Date): string {
  const params = new URLSearchParams()
  const age = ageOn(draft.birthDate, today)
  if (age != null) params.set('age', String(age))
  const max = draft.maxHrKnown ? number(draft.maxHr) : undefined
  if (max != null) params.set('max_heart_rate', String(Math.round(max)))
  const rest = number(draft.restHr)
  if (rest != null) params.set('resting_heart_rate', String(Math.round(rest)))
  const seconds = raceSeconds(draft)
  if (draft.paceMode === 'race' && seconds != null) {
    params.set('race_km', String(raceKm(draft)))
    params.set('race_seconds', String(seconds))
  }
  return params.toString()
}
