export type RaceType =
  | 'trail'
  | 'road'
  | 'ultra'
  | 'other'


export type RaceStatus =
  | 'planned'
  | 'completed'
  | 'abandoned'
  | 'not_participated'


export type RacePriority =
  | 'primary'
  | 'training'

export type RaceResultSource =
  | 'activity'
  | 'manual'
  | 'none'


export interface RaceActualResult {
  source: RaceResultSource

  activityId?: string

  distanceKm?: number
  elevationGainM?: number
  durationMinutes?: number

  trainingLoad?: number
}


export interface RaceActivityCandidate {
  id: string

  provider: string
  providerActivityId: string

  name: string
  sportType: string

  startAtLocal?: string

  movingTimeSeconds?: number

  distanceM?: number
  elevationGainM?: number

  trainingLoad?: number
  feel?: number
}

export interface Race {
  id: string

  // Informations sur la course
  name: string
  location: string
  date: string
  type: RaceType

  // Rôle dans la planification
  priority: RacePriority

  distanceKm: number
  elevationGainM?: number
  targetTimeMinutes?: number
  /** Heure de départ « HH:MM ». */
  startTime?: string
  /** Course de préparation : comment l'athlète la court. */
  raceRole?: RaceRole

  // Résultat
  status: RaceStatus
  actualDistanceKm?: number
  actualElevationGainM?: number
  actualTimeMinutes?: number
  ranking?: number
  activityId?: string

  actualResult: RaceActualResult

  // Retour personnel
  notes?: string

  planningWarning?: string
}


/** Course de préparation : entraînement, préparation ou répétition générale. */
/** « time_trial » : chrono en solo créé par l'objectif 5 km / 10 km (course principale). */
export type RaceRole = 'training' | 'preparation' | 'rehearsal' | 'time_trial'
