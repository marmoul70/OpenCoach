/** Semaines de cette semaine jusqu'à la prochaine course : charge prévue, phase, repères. */

import type { CoachTrainingPhase } from '../../coach/types'
import { PHASE_NAMES, weeksUntilRace } from '../../widgets/racePhases'
import type { CoachTrajectory, CoachTrajectoryRace, CoachTrajectoryWeek } from '../trajectoryApi'

import { formatMinutes } from './weekLoad'

export interface RoadWeek {
  weekStart: string
  phase: CoachTrainingPhase
  /** Charge prévue, rapportée à la plus grosse semaine (0 à 1). */
  load: number
  light: boolean
  label: string
  detail: string | null
}

export interface RaceRoad {
  race: CoachTrajectoryRace
  daysLeft: number
  weeks: RoadWeek[]
  /** Courses suivantes. */
  next: CoachTrajectoryRace[]
}

/** Teinte de chaque phase : du bleu clair au bleu franc, gris quand on lève le pied. */
export const PHASE_COLORS: Record<CoachTrainingPhase, string> = {
  foundation: 'color-mix(in srgb, var(--oc-accent) 28%, var(--oc-surface))',
  base: 'color-mix(in srgb, var(--oc-accent) 28%, var(--oc-surface))',
  build: 'color-mix(in srgb, var(--oc-accent) 55%, var(--oc-surface))',
  specific: 'var(--oc-accent)',
  taper: 'var(--oc-neutral-mark)',
  recovery: 'var(--oc-neutral-mark)',
  return_to_training: 'var(--oc-neutral-mark)',
}

function weekLabel(week: CoachTrajectoryWeek): string {
  if (week.raceWeek) return 'Semaine de course'
  if (week.longRunRehearsal) return 'Répétition générale'
  if (week.weekendShock) return 'Week-end choc'
  if (week.weekType === 'recovery') return 'Semaine allégée'
  if (week.weekType === 'taper') return 'Affûtage'
  if (week.weekType === 'return_to_training') return 'Reprise'
  if (week.weekType === 'suspended') return 'En pause'
  return 'Travail'
}

function dayDistance(from: Date, date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000)
}

export function raceRoad(trajectory: CoachTrajectory | null, today = new Date()): RaceRoad | null {
  if (!trajectory) return null
  const coming = trajectory.races
    .filter(race => dayDistance(today, race.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  const race = coming[0] ?? { name: trajectory.targetRaceName, date: trajectory.targetRaceDate, priority: 'primary' as const }
  const weeks = weeksUntilRace(trajectory, race.date, today).map(item => item.week)
  if (weeks.length === 0) return null
  const highest = Math.max(1, ...weeks.map(week => week.targetLoad))

  return {
    race,
    daysLeft: dayDistance(today, race.date),
    next: coming.slice(1),
    weeks: weeks.map(week => ({
      weekStart: week.weekStart,
      phase: week.phase,
      load: Math.max(0.06, week.targetLoad / highest),
      light: week.weekType === 'recovery',
      label: weekLabel(week),
      detail: week.longRunTargetMinutes
        ? `sortie longue ${formatMinutes(week.longRunTargetMinutes).replaceAll(' ', '\u00a0')}${week.longRunElevationGainM ? `, D+\u00a0${Math.round(week.longRunElevationGainM)}\u00a0m` : ''}`
        : null,
    })),
  }
}

/** Semaines consécutives d'une même phase, pour la liste du téléphone. */
export function phaseGroups(weeks: RoadWeek[]): { phase: CoachTrainingPhase, label: string, weeks: RoadWeek[] }[] {
  const groups: { phase: CoachTrainingPhase, label: string, weeks: RoadWeek[] }[] = []
  for (const week of weeks) {
    const last = groups.at(-1)
    if (last?.phase === week.phase) last.weeks.push(week)
    else groups.push({ phase: week.phase, label: PHASE_NAMES[week.phase], weeks: [week] })
  }
  return groups
}

/** « Travail · sortie longue 2 h 10 ». */
export function weekText(week: RoadWeek): string {
  return [week.label, week.detail].filter(Boolean).join(' · ')
}

export function shortDate(date: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`))
}

export function raceLine(race: CoachTrajectoryRace): string {
  return [
    shortDate(race.date),
    race.distanceKm ? `${race.distanceKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` : null,
    race.elevationGainM ? `D+ ${Math.round(race.elevationGainM)} m` : null,
  ].filter(Boolean).join(' · ')
}
