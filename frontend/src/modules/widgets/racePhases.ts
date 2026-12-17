/**
 * Phases de préparation d'une course, en segments consécutifs, pour la
 * frise du compte à rebours. Les semaines de récupération ou de reprise
 * glissées entre deux phases rejoignent la phase qui précède (la frise
 * montre le chemin, pas chaque semaine).
 */

import type { PreparationWeek } from '../races/RaceDetails/racePreparation'
import type { CoachTrainingPhase } from '../coach/types'
import type { CoachTrajectory } from '../training/trajectoryApi'

export const PHASE_NAMES: Record<CoachTrainingPhase, string> = {
  foundation: 'Fondation',
  base: 'Base',
  build: 'Développement',
  specific: 'Spécifique',
  taper: 'Affûtage',
  recovery: 'Récupération',
  return_to_training: 'Reprise',
}

const IN_BETWEEN = new Set<CoachTrainingPhase>(['recovery', 'return_to_training'])

export interface PhaseSegment {
  phase: CoachTrainingPhase
  label: string
  weeks: number
  current: boolean
  done: boolean
}

function merge(segments: PhaseSegment[]): PhaseSegment[] {
  const merged: PhaseSegment[] = []
  for (const segment of segments) {
    const last = merged.at(-1)
    if (last && last.phase === segment.phase) {
      last.weeks += segment.weeks
      last.current ||= segment.current
      last.done = segment.done
    } else {
      merged.push({ ...segment })
    }
  }
  return merged
}

export function phaseSegments(weeks: PreparationWeek[]): PhaseSegment[] {
  const raw: PhaseSegment[] = []
  for (const { week, state } of weeks) {
    const last = raw.at(-1)
    const phase = IN_BETWEEN.has(week.phase) && last ? last.phase : week.phase
    raw.push({ phase, label: PHASE_NAMES[phase], weeks: 1, current: state === 'current', done: state === 'past' })
  }
  const grouped = merge(raw)
  // Un affûtage avant une course de préparation n'est qu'une pause dans la
  // phase : seul le dernier (avant la course visée) reste sur la frise.
  const lastIndex = grouped.length - 1
  return merge(grouped.map((segment, index) => {
    const previous = grouped[index - 1]
    return segment.phase === 'taper' && index < lastIndex && previous
      ? { ...segment, phase: previous.phase, label: previous.label }
      : segment
  }))
}

/** Sortie longue visée cette semaine (ou la prochaine connue), en minutes. */
export function currentLongRun(weeks: PreparationWeek[]): number | null {
  const upcoming = weeks.filter(item => item.state !== 'past')
  return upcoming.find(item => item.week.longRunTargetMinutes)?.week.longRunTargetMinutes ?? null
}


function mondayOf(day: Date): string {
  const copy = new Date(day.getFullYear(), day.getMonth(), day.getDate())
  copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7))
  return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(copy.getDate()).padStart(2, '0')}`
}

/**
 * Semaines du programme de cette semaine jusqu'à la course, quelle que soit
 * la course qu'elles préparent (une course de préparation peut s'intercaler).
 */
export function weeksUntilRace(trajectory: CoachTrajectory | null, raceDate: string, today = new Date()): PreparationWeek[] {
  if (!trajectory) return []
  const current = mondayOf(today)
  return trajectory.weeks
    .filter(week => week.weekStart >= current && week.weekStart <= raceDate)
    .map(week => ({ week, state: week.weekStart === current ? 'current' : 'future', milestones: [] }))
}
