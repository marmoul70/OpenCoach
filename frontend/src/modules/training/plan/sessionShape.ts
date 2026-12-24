/**
 * Profil d'une séance pour le Plan : une suite de blocs (largeur = durée,
 * hauteur et couleur = zone), répétitions et récupérations comprises quand
 * la séance les prescrit ; et son résumé en une ligne.
 */

import { formatPace } from '../../activities/ActivityStreams/format'
import { isNonCardioSession, sessionZone, sessionZoneSegments, type ZoneSegment } from '../../today/zones'
import type { TrainingSession } from '../types'

import { formatMinutes } from './weekLoad'

interface Interval {
  repetitions?: number | null
  work_duration?: number | null
  work_unit?: string | null
  work_distance_meters?: number | null
  recovery_duration?: number | null
  recovery_unit?: string | null
}

interface WorkStructure {
  intervals?: Interval[] | null
  circuit?: { repetitions?: number | null } | null
}

interface Target {
  reference?: string
  pace_fastest_seconds_per_km?: number | null
  pace_slowest_seconds_per_km?: number | null
}

/** `raised` : même zone que le reste, mais un peu plus vite (fin progressive d'une sortie longue). */
export interface ProfileSegment extends ZoneSegment {
  raised?: boolean
}

interface Block {
  phase?: string
  description?: string | null
  duration_minutes?: number | null
  intensity?: { targets?: Target[] }
}

/** Au-delà, les répétitions ne se distinguent plus : un seul bloc. */
const MAX_BARS = 48

function blocksOf(session: TrainingSession): Block[] {
  const blocks = session.prescription?.blocks
  return Array.isArray(blocks) ? blocks as Block[] : []
}

function intervalsOf(session: TrainingSession): Interval[] {
  const structure = session.prescription?.work_structure as WorkStructure | null | undefined
  return Array.isArray(structure?.intervals) ? structure.intervals : []
}

function minutesOf(value: number | null | undefined, unit: string | null | undefined): number | null {
  if (value == null) return null
  return unit === 'seconds' ? value / 60 : value
}

/** Allure visée (s/km) du bloc de travail, la plus rapide et la plus lente. */
function workPace(session: TrainingSession): { fastest: number, slowest: number } | null {
  const main = blocksOf(session).find(block => block.phase === 'main')
  const target = main?.intensity?.targets?.find(item => item.pace_fastest_seconds_per_km && item.pace_slowest_seconds_per_km)
  return target
    ? { fastest: target.pace_fastest_seconds_per_km as number, slowest: target.pace_slowest_seconds_per_km as number }
    : null
}

/** Répétitions et récupérations du bloc de travail, ou null s'il est continu. */
function repetitionSegments(session: TrainingSession): ZoneSegment[] | null {
  const zone = sessionZone(session)
  const pace = workPace(session)
  const segments: ZoneSegment[] = []

  for (const interval of intervalsOf(session)) {
    const work = minutesOf(interval.work_duration, interval.work_unit)
      ?? (interval.work_distance_meters && pace
        ? interval.work_distance_meters / 1000 * (pace.fastest + pace.slowest) / 2 / 60
        : null)
    if (!work) return null
    const rest = minutesOf(interval.recovery_duration, interval.recovery_unit)
    for (let index = 0; index < (interval.repetitions ?? 1); index += 1) {
      segments.push({ zone, minutes: work })
      if (rest) segments.push({ zone: 1, minutes: rest })
    }
  }

  // Après la dernière répétition, c'est déjà le retour au calme.
  if (segments.at(-1)?.zone === 1 && zone !== 1) segments.pop()
  return segments.length > 1 && segments.length <= MAX_BARS ? segments : null
}

const FINISH = /(\d+) dernières min (?:en endurance active|à l'effort du jour J)/
const LONG_BLOCKS = /(\d+) × (\d+) min [^.]*?récup (\d+) min/

/** Sortie longue : fin plus rapide ou blocs au milieu, écrits dans la consigne. */
function longRunSegments(session: TrainingSession, base: ZoneSegment): ProfileSegment[] | null {
  if (session.type !== 'long_endurance') return null
  const text = blocksOf(session).find(block => block.phase === 'main')?.description ?? ''
  const { zone, minutes } = base

  const finish = Number(FINISH.exec(text)?.[1] ?? 0)
  if (finish && finish < minutes) return [{ zone, minutes: minutes - finish }, { zone, minutes: finish, raised: true }]

  const blocks = LONG_BLOCKS.exec(text)
  if (!blocks) return null
  const [count, work, rest] = blocks.slice(1).map(Number)
  const free = minutes - count * work - (count - 1) * rest
  if (free <= 0) return null
  const before = text.includes('après 30 min faciles') ? Math.min(30, free) : free / 2
  return [
    { zone, minutes: before },
    ...Array.from({ length: count }, (_, index): ProfileSegment[] => [
      ...(index > 0 ? [{ zone, minutes: rest }] : []),
      { zone, minutes: work, raised: true },
    ]).flat(),
    { zone, minutes: free - before },
  ].filter(segment => segment.minutes > 0)
}

export function profileSegments(session: TrainingSession): ProfileSegment[] {
  const blocks = blocksOf(session).filter(block => (block.duration_minutes ?? 0) > 0)
  const base = sessionZoneSegments(session)
  const repetitions = repetitionSegments(session)
  if (base.length !== blocks.length) return base
  return base.flatMap((segment, index) => (
    blocks[index].phase === 'main' ? repetitions ?? longRunSegments(session, segment) ?? [segment] : [segment]
  ))
}

/** Temps de passage sous le profil : départ, début et fin du travail, arrivée (position en %). */
export function profileTimes(session: TrainingSession): { percent: number, text: string }[] {
  const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, '0')}`
  const blocks = blocksOf(session).filter(block => (block.duration_minutes ?? 0) > 0)
  const total = blocks.reduce((sum, block) => sum + (block.duration_minutes ?? 0), 0) || session.durationMinutes
  if (!total) return []
  const times = [{ percent: 0, text: clock(0) }]
  let elapsed = 0
  for (const block of blocks.slice(0, -1)) {
    elapsed += block.duration_minutes ?? 0
    const percent = elapsed / total * 100
    // Trop près du précédent ou de l'arrivée : les textes se toucheraient.
    if (percent - times[times.length - 1].percent >= 12 && percent <= 80) times.push({ percent, text: clock(elapsed) })
  }
  return [...times, { percent: 100, text: clock(total) }]
}

/** Repères sous le profil : « Échauffement 20 min », « Travail 23 min », « Calme 12 min ». */
export function profileLabels(session: TrainingSession): string[] {
  const total = (phase: string) => blocksOf(session)
    .filter(block => block.phase === phase)
    .reduce((sum, block) => sum + (block.duration_minutes ?? 0), 0)
  const warmup = total('warmup')
  const main = total('main')
  const cooldown = total('cooldown')
  if (!main || (!warmup && !cooldown)) return []
  return [
    warmup ? `Échauffement ${formatMinutes(warmup)}` : null,
    `${intervalsOf(session).length > 0 ? 'Travail' : 'Cœur'} ${formatMinutes(main)}`,
    cooldown ? `Calme ${formatMinutes(cooldown)}` : null,
  ].filter((label): label is string => label !== null)
}

function readable(minutes: number): string {
  const seconds = Math.round(minutes * 60)
  if (seconds < 60) return `${seconds} s`
  const rest = seconds % 60
  return rest ? `${Math.floor(seconds / 60)} min ${String(rest).padStart(2, '0')}` : `${seconds / 60} min`
}

/** « 4 × 5 min à 4:39–4:49 /km » ; null si le travail n'est pas d'un seul format. */
export function workSummary(session: TrainingSession): string | null {
  const intervals = intervalsOf(session)
  if (intervals.length !== 1) return null
  const [interval] = intervals
  const minutes = minutesOf(interval.work_duration, interval.work_unit)
  const effort = minutes ? readable(minutes) : interval.work_distance_meters ? `${interval.work_distance_meters} m` : null
  if (!effort) return null
  const pace = workPace(session)
  const reps = interval.repetitions && interval.repetitions > 1 ? `${interval.repetitions} × ${effort}` : effort
  return pace ? `${reps} à ${formatPace(pace.fastest).replace(' /km', '')}–${formatPace(pace.slowest)}` : reps
}

/** Détail court d'une séance : durée, distance, zone, D+. */
export function sessionMeta(session: TrainingSession): string {
  return [
    session.durationMinutes ? formatMinutes(session.durationMinutes) : null,
    session.distanceKm !== undefined ? `${session.distanceKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0km` : null,
    // Sans cardio : la zone cardiaque ne veut rien dire.
    isNonCardioSession(session) ? null : `Z${sessionZone(session)}`,
    session.elevationGainM ? `D+\u00a0${Math.round(session.elevationGainM)}\u00a0m` : null,
  ].filter(Boolean).join('\u00a0· ')
}
