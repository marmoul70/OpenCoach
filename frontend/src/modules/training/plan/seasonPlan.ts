/**
 * « Ta saison » : toute la préparation jusqu'à l'objectif principal, semaine par
 * semaine. Règles pures : semaines passées = temps réellement couru (tendances),
 * semaines à venir = temps prévu par la trajectoire du coach.
 */

import type { CoachTrainingPhase } from '../../coach/types'
import { PHASE_NAMES } from '../../widgets/racePhases'
import type { CoachTrajectory, CoachTrajectoryRace, CoachTrajectoryWeek } from '../trajectoryApi'

export interface SeasonWeek {
  weekStart: string
  state: 'past' | 'current' | 'future'
  /** Phase prévue (semaines à venir seulement). */
  phase: CoachTrainingPhase | null
  /** Minutes prévues (à venir) ou courues (passées). */
  minutes: number | null
  light: boolean
  label: string
  longRunMinutes: number | null
  elevationGainM: number | null
  races: CoachTrajectoryRace[]
}

export interface SeasonBlock {
  phase: CoachTrainingPhase
  label: string
  from: string
  to: string
  weeks: number
  minutes: number
  focus: string
  /** Courses tombant dans le bloc. */
  races: string[]
}

export interface SeasonPlan {
  race: { name: string, date: string }
  daysLeft: number
  weekNumber: number
  totalWeeks: number
  weeks: SeasonWeek[]
  blocks: SeasonBlock[]
  races: CoachTrajectoryRace[]
  plannedMinutes: number
  doneMinutes: number
  longestRunMinutes: number | null
}

/** Ce qu'on travaille dans chaque phase, en une ligne (même texte que « La méthode du coach »). */
export const PHASE_FOCUS: Record<CoachTrainingPhase, string> = {
  foundation: 'Reprendre l’habitude : endurance facile et renforcement.',
  base: 'Construire le moteur aérobie et le corps : endurance, renforcement, premières séances de qualité.',
  build: 'Plus d’intensité, la sortie longue s’allonge.',
  specific: 'À l’allure et sur le terrain de la course.',
  taper: 'Moins de volume, même rythme : arriver frais.',
  recovery: 'Récupérer et assimiler.',
  return_to_training: 'Reprendre doucement après un arrêt.',
}

export function mondayOf(day: Date): string {
  const copy = new Date(day.getFullYear(), day.getMonth(), day.getDate())
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7))
  return isoDay(copy)
}

function isoDay(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const date = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${date}`
}

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  return isoDay(new Date(year, month - 1, day + days))
}

function daysBetween(from: string, to: string): number {
  const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) }
  return Math.round((parse(to) - parse(from)) / 86_400_000)
}

function weekLabel(week: CoachTrajectoryWeek): string {
  if (week.raceWeek) return 'Semaine de course'
  if (week.longRunRehearsal) return 'Répétition générale'
  if (week.weekendShock) return 'Week-end choc'
  if (week.weekType === 'recovery') return 'Semaine allégée'
  if (week.weekType === 'taper') return 'Affûtage'
  if (week.weekType === 'return_to_training') return 'Reprise'
  return 'Travail'
}

export function seasonPlan(
  trajectory: CoachTrajectory | null,
  doneByWeek: Record<string, number>,
  today = new Date(),
): SeasonPlan | null {
  if (!trajectory || trajectory.weeks.length === 0) return null
  const current = mondayOf(today)
  const todayIso = isoDay(today)
  const raceDate = trajectory.targetRaceDate
  const start = trajectory.preparationStartDate <= current ? mondayOf(new Date(`${trajectory.preparationStartDate}T12:00:00`)) : current
  const planned = new Map(trajectory.weeks.map(week => [week.weekStart, week]))
  const racesOf = (weekStart: string) => trajectory.races.filter(race => race.date >= weekStart && race.date <= addDays(weekStart, 6))

  const weeks: SeasonWeek[] = []
  for (let monday = start; monday <= raceDate; monday = addDays(monday, 7)) {
    const plan = planned.get(monday)
    const state = monday < current ? 'past' : monday === current ? 'current' : 'future'
    if (state === 'past') {
      weeks.push({
        weekStart: monday, state, phase: null, minutes: doneByWeek[monday] ?? 0, light: false,
        label: 'Fait', longRunMinutes: null, elevationGainM: null, races: racesOf(monday),
      })
      continue
    }
    if (!plan) continue
    weeks.push({
      weekStart: monday,
      state,
      phase: plan.phase,
      minutes: plan.targetMinutes ?? null,
      light: plan.weekType === 'recovery' || plan.weekType === 'taper',
      label: weekLabel(plan),
      longRunMinutes: plan.longRunTargetMinutes ?? null,
      elevationGainM: plan.longRunElevationGainM ?? null,
      races: racesOf(monday),
    })
  }
  if (weeks.length === 0) return null

  const blocks: SeasonBlock[] = []
  for (const week of weeks) {
    if (!week.phase) continue
    const last = blocks.at(-1)
    if (last && last.phase === week.phase && addDays(last.to, 1) === week.weekStart) {
      last.to = addDays(week.weekStart, 6)
      last.weeks += 1
      last.minutes += week.minutes ?? 0
      last.races.push(...week.races.map(race => race.name))
    } else {
      blocks.push({
        phase: week.phase, label: PHASE_NAMES[week.phase], from: week.weekStart, to: addDays(week.weekStart, 6),
        weeks: 1, minutes: week.minutes ?? 0, focus: PHASE_FOCUS[week.phase],
        races: week.races.map(race => race.name),
      })
    }
  }

  const future = weeks.filter(week => week.state !== 'past')
  const longRuns = future.map(week => week.longRunMinutes ?? 0).filter(value => value > 0)
  const index = weeks.findIndex(week => week.state === 'current')
  return {
    race: { name: trajectory.targetRaceName, date: raceDate },
    daysLeft: Math.max(0, daysBetween(todayIso, raceDate)),
    weekNumber: index >= 0 ? index + 1 : 1,
    totalWeeks: weeks.length,
    weeks,
    blocks,
    races: trajectory.races.filter(race => race.date >= start && race.date <= raceDate),
    // Semaine en cours : seulement ce qui reste à faire (le fait est dans « Déjà couru »).
    plannedMinutes: Math.round(future.reduce((sum, week) => sum + (week.state === 'current'
      ? Math.max(0, (week.minutes ?? 0) - (doneByWeek[current] ?? 0))
      : week.minutes ?? 0), 0)),
    // Passé de la préparation + ce qui est déjà couru cette semaine.
    doneMinutes: Math.round(weeks.filter(week => week.state === 'past').reduce((sum, week) => sum + (week.minutes ?? 0), 0) + (doneByWeek[current] ?? 0)),
    longestRunMinutes: longRuns.length ? Math.max(...longRuns) : null,
  }
}
