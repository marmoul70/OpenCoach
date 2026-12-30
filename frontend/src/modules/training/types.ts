export type TrainingSessionType =
  | 'easy'
  | 'tempo'
  | 'interval'
  | 'long'
  | 'recovery'
  | 'trail'
  | 'rest'
  | 'supplementary'
  | 'aerobic_easy'
  | 'long_endurance'
  | 'threshold'
  | 'vo2max'
  | 'speed_development'
  | 'strength_lower_body'
  | 'physiological_test'


export type TrainingSessionStatus =
  | 'planned'
  | 'completed'
  | 'skipped'

export type IntervalsSyncStatus =
  | 'pending'
  | 'synced'
  | 'update_required'
  | 'failed'
  | 'deleted'


export interface TrainingSession {
  id: string
  date: string
  type: TrainingSessionType
  sportType: string
  title: string
  description: string
  durationMinutes: number
  distanceKm?: number
  elevationGainM?: number
  intensity: string
  heartRateZone?: string
  status: TrainingSessionStatus
  activityId?: string

  intervalsExternalId?: string
  intervalsEventId?: string
  intervalsSyncStatus?: IntervalsSyncStatus
  intervalsLastSyncedAt?: string
  intervalsPayloadHash?: string
  intervalsSyncError?: string

  prescription?: Record<string, unknown>
  corosSyncStatus?: 'pending' | 'synced' | 'failed' | 'unknown'
  corosScheduledDate?: string
  corosSyncStartedAt?: string
  corosLastSyncedAt?: string
  corosSyncError?: string
  /** Séance en plus, pas sur une montre : l'athlète peut la supprimer. */
  deletable?: boolean
}

export interface TrainingSessionCreate {
  date: string
  type: TrainingSessionType
  sportType: string
  title: string
  description: string
  durationMinutes: number
  distanceKm?: number
  elevationGainM?: number
  intensity: string
  heartRateZone?: string
  status: TrainingSessionStatus
  activityId?: string
}

export interface TrainingAvailableActivity {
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
