import type {
  CoachTrainingPhase,
  CoachWeekType,
} from '../coach/types'


export type CoachTrajectoryMode =
  | 'maintenance'
  | 'race_preparation'


export interface CoachTrajectoryWeek {
  weekStart: string
  weekEnd: string

  mode: CoachTrajectoryMode

  phase: CoachTrainingPhase
  weekType: CoachWeekType

  phaseWeekIndex: number

  targetLoad: number
  loadMin: number
  loadMax: number

  // Préparation des courses (objectif et préparatoires).
  focusRaceName?: string
  focusRaceDate?: string
  focusRacePrimary: boolean
  raceWeek: boolean
  longRunTargetMinutes?: number
  longRunElevationGainM?: number
  longRunRehearsal: boolean
  weekendShock: boolean
  /** Temps prévu de la semaine, en minutes (null si le coach ne l'a pas fixé). */
  targetMinutes?: number | null
}


export interface CoachTrajectoryRace {
  name: string
  date: string
  priority: 'primary' | 'training'
  distanceKm?: number
  elevationGainM?: number
}


export interface CoachTrajectory {
  targetRaceName: string
  targetRaceDate: string

  preparationStartDate: string

  weeks: CoachTrajectoryWeek[]

  races: CoachTrajectoryRace[]
}


interface CoachTrajectoryWeekApiResponse {
  week_start: string
  week_end: string

  mode: CoachTrajectoryMode

  phase: CoachTrainingPhase
  week_type: CoachWeekType

  phase_week_index: number

  target_load: number
  load_min: number
  load_max: number

  focus_race_name?: string | null
  focus_race_date?: string | null
  focus_race_primary?: boolean
  race_week?: boolean
  long_run_target_minutes?: number | null
  long_run_elevation_gain_m?: number | null
  long_run_rehearsal?: boolean
  weekend_shock?: boolean
  target_duration_minutes?: number | null
}


interface CoachTrajectoryRaceApiResponse {
  name: string
  date: string
  priority: 'primary' | 'training'
  distance_km?: number | null
  elevation_gain_m?: number | null
}


interface CoachTrajectoryApiResponse {
  target_race_name: string
  target_race_date: string

  preparation_start_date: string

  weeks: CoachTrajectoryWeekApiResponse[]

  races?: CoachTrajectoryRaceApiResponse[]
}


export async function fetchCoachTrajectory():
Promise<CoachTrajectory | null> {
  const response =
    await fetch(
      '/api/coach/trajectory',
    )

  if (!response.ok) {
    throw new Error(
      `Impossible de charger la trajectoire (${response.status}).`,
    )
  }

  const data =
    (
      await response.json()
    ) as CoachTrajectoryApiResponse | null

  if (!data) {
    return null
  }

  return {
    targetRaceName:
      data.target_race_name,

    targetRaceDate:
      data.target_race_date,

    preparationStartDate:
      data.preparation_start_date,

    weeks:
      data.weeks.map(
        (week) => ({
          weekStart:
            week.week_start,

          weekEnd:
            week.week_end,

          mode:
            week.mode,

          phase:
            week.phase,

          weekType:
            week.week_type,

          phaseWeekIndex:
            week.phase_week_index,

          targetLoad:
            week.target_load,

          loadMin:
            week.load_min,

          loadMax:
            week.load_max,

          focusRaceName:
            week.focus_race_name
            ?? undefined,

          focusRaceDate:
            week.focus_race_date
            ?? undefined,

          focusRacePrimary:
            week.focus_race_primary
            ?? false,

          raceWeek:
            week.race_week
            ?? false,

          longRunTargetMinutes:
            week.long_run_target_minutes
            ?? undefined,

          longRunElevationGainM:
            week.long_run_elevation_gain_m
            ?? undefined,

          longRunRehearsal: week.long_run_rehearsal ?? false,
          weekendShock: week.weekend_shock ?? false,
          targetMinutes: week.target_duration_minutes ?? null,
        }),
      ),

    races:
      (data.races ?? []).map(
        (race) => ({
          name: race.name,
          date: race.date,
          priority: race.priority,
          distanceKm:
            race.distance_km
            ?? undefined,
          elevationGainM:
            race.elevation_gain_m
            ?? undefined,
        }),
      ),
  }
}
