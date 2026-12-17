/** Semaines de préparation d'une course, tirées de la trajectoire du coach. */

import type { CoachTrajectory, CoachTrajectoryWeek } from '../../training/trajectoryApi'

export interface PreparationWeek {
  week: CoachTrajectoryWeek
  state: 'past' | 'current' | 'future'
  milestones: string[]
}

function mondayOf(today: Date): string {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12)
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

export function preparationWeeks(
  trajectory: CoachTrajectory | null,
  race: { name: string, date: string },
  today = new Date(),
): PreparationWeek[] {
  if (!trajectory) return []
  const current = mondayOf(today)
  const weeks = trajectory.weeks.filter(week => week.focusRaceName === race.name && week.focusRaceDate === race.date)
  return weeks.map((week, index) => {
    const milestones: string[] = []
    if (week.raceWeek) milestones.push('Semaine de course')
    if (week.longRunRehearsal) milestones.push('Répétition générale')
    if (week.weekendShock) milestones.push('Week-end choc')
    // Début de l'affûtage seulement (la phase est déjà écrite sur chaque semaine).
    if (week.phase === 'taper' && !week.raceWeek && weeks[index - 1]?.phase !== 'taper') milestones.push('Début de l’affûtage')
    return {
      week,
      state: week.weekStart < current ? 'past' : week.weekStart === current ? 'current' : 'future',
      milestones,
    }
  })
}

/** Prochaine étape clé (hors semaine en cours), pour le résumé en tête. */
export function nextMilestone(weeks: PreparationWeek[]): PreparationWeek | null {
  return weeks.find(item => item.state === 'future' && item.milestones.length > 0) ?? null
}

export interface PreparationBar {
  weekStart: string
  phase: CoachTrajectoryWeek['phase']
  /** Hauteur, rapportée à la plus longue sortie (0 à 1). */
  share: number
  /** Durée écrite au-dessus : semaine en cours et plus longue sortie seulement. */
  value: string
  label: string
  current: boolean
  race: boolean
}

function shortDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  return hours === 0 ? `${rest} min` : rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`
}

/** Une barre par semaine : durée de la sortie longue visée, drapeau la semaine de course. */
export function preparationBars(weeks: PreparationWeek[]): PreparationBar[] {
  const minutes = weeks.map(({ week }) => (week.raceWeek ? 0 : week.longRunTargetMinutes ?? 0))
  const longest = Math.max(...minutes, 1)
  const peak = minutes.lastIndexOf(longest)
  // Une date sur deux (ou trois) quand il y a beaucoup de semaines : elles se toucheraient.
  const step = Math.ceil(weeks.length / 8)
  return weeks.map(({ week, state }, index) => {
    const [, month, day] = week.weekStart.split('-').map(Number)
    const previousMonth = index > 0 ? Number(weeks[index - 1].week.weekStart.split('-')[1]) : 0
    const current = state === 'current'
    // Deux durées côte à côte se toucheraient : la plus longue l'emporte sur la semaine en cours.
    const written = minutes[index] > 0 && (index === peak || (current && Math.abs(index - peak) > 1))
    return {
      weekStart: week.weekStart,
      phase: week.phase,
      share: Math.max(minutes[index] / longest, 0.06),
      value: written ? shortDuration(minutes[index]) : '',
      label: index % step !== 0 ? '' : step > 1 || month !== previousMonth ? `${day}/${month}` : String(day),
      current,
      race: week.raceWeek,
    }
  })
}
