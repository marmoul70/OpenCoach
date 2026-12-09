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
