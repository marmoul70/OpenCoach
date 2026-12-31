import { fromServer, type ApiResponse } from '../api/types'
import type {
  TrainingAvailableActivity,
  TrainingSession,
  TrainingSessionCreate,
  TrainingSessionStatus,
} from '../../modules/training/types'

interface TrainingSessionApiResponse {
  id: string
  date: string
  type: TrainingSession['type']
  sport_type: string
  title: string
  description: string
  duration_minutes: number
  distance_km: number | null
  elevation_gain_m: number | null
  intensity: string
  heart_rate_zone: string | null
  status: TrainingSessionStatus
  activity_id: string | null

  // Champs de synchro : le serveur peut les omettre (valeur par défaut).
  intervals_external_id?: string | null
  intervals_event_id?: string | null
  intervals_sync_status?:
    TrainingSession['intervalsSyncStatus'] | null
  intervals_last_synced_at?: string | null
  intervals_payload_hash?: string | null
  intervals_sync_error?: string | null

  prescription?: Record<string, unknown> | null
  coros_sync_status?: TrainingSession['corosSyncStatus'] | null
  coros_scheduled_date?: string | null
  coros_sync_started_at?: string | null
  coros_last_synced_at?: string | null
  coros_sync_error?: string | null
  deletable?: boolean
}

interface TrainingAvailableActivityApiResponse {
  id: string
  provider: string
  provider_activity_id: string
  name: string
  sport_type: string
  start_at_local: string | null
  moving_time_seconds: number | null
  distance_m: number | null
  elevation_gain_m: number | null
  training_load: number | null
  feel: number | null
}

function mapTrainingSession(
  data: TrainingSessionApiResponse,
): TrainingSession {
  return {
    id: data.id,
    date: data.date,
    type: data.type,
    sportType: data.sport_type,
    title: data.title,
    description: data.description,
    durationMinutes: data.duration_minutes,
    distanceKm: data.distance_km ?? undefined,
    elevationGainM: data.elevation_gain_m ?? undefined,
    intensity: data.intensity,
    heartRateZone: data.heart_rate_zone ?? undefined,
    status: data.status,
    activityId: data.activity_id ?? undefined,

    intervalsExternalId:
      data.intervals_external_id ?? undefined,

    intervalsEventId:
      data.intervals_event_id ?? undefined,

    intervalsSyncStatus:
      data.intervals_sync_status ?? undefined,

    intervalsLastSyncedAt:
      data.intervals_last_synced_at ?? undefined,

    intervalsPayloadHash:
      data.intervals_payload_hash ?? undefined,

    intervalsSyncError:
      data.intervals_sync_error ?? undefined,

    prescription:
      data.prescription ?? undefined,

    corosSyncStatus:
      data.coros_sync_status ?? undefined,

    corosScheduledDate:
      data.coros_scheduled_date ?? undefined,

    corosSyncStartedAt:
      data.coros_sync_started_at ?? undefined,

    corosLastSyncedAt:
      data.coros_last_synced_at ?? undefined,

    corosSyncError:
      data.coros_sync_error ?? undefined,

    deletable: data.deletable ?? false,
  }
}

export interface CorosWorkoutPushResult {
  status: 'synced'
  lastSyncedAt?: string
  message: string
}

interface CorosWorkoutPushApiResponse {
  status: 'synced'
  last_synced_at: string | null
  message: string
}

export async function pushTrainingSessionToCoros(
  sessionId: string,
  confirmedNoDuplicate = false,
): Promise<CorosWorkoutPushResult> {
  const response = await fetch(
    `/api/integrations/coros/workouts/${sessionId}/push`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        confirmed_no_duplicate: confirmedNoDuplicate,
      }),
    },
  )

  if (!response.ok) {
    throw await readApiError(
      response,
      `Impossible d'envoyer la séance à COROS (${response.status}).`,
    )
  }

  const data = (
    await response.json()
  ) as CorosWorkoutPushApiResponse

  return {
    status: data.status,
    lastSyncedAt: data.last_synced_at ?? undefined,
    message: data.message,
  }
}


export async function fetchTrainingSessions(
  start: string,
  end: string,
): Promise<TrainingSession[]> {
  const params = new URLSearchParams({
    start,
    end,
  })

  const response = await fetch(
    `/api/training-sessions?${params.toString()}`,
  )

  if (!response.ok) {
    throw new Error(
      `Impossible de charger les séances (${response.status}).`,
    )
  }

  // Type du serveur (généré) vérifié face au type de l'écran.
  const data: ApiResponse<'/api/training-sessions'> =
    await response.json()

  return data.map(item => mapTrainingSession(fromServer<TrainingSessionApiResponse>(item)))
}

export async function fetchTrainingSession(
  sessionId: string,
): Promise<TrainingSession> {
  const response = await fetch(
    `/api/training-sessions/${encodeURIComponent(sessionId)}`,
  )

  if (!response.ok) {
    throw new Error(
      response.status === 404 || response.status === 422
        ? 'Cette séance est introuvable : elle a peut-être été remplacée dans ton plan.'
        : `Impossible de charger la séance (${response.status}).`,
    )
  }

  return mapTrainingSession(
    (await response.json()) as TrainingSessionApiResponse,
  )
}


export async function updateTrainingSessionStatus(
  sessionId: string,
  status: TrainingSessionStatus,
): Promise<TrainingSession> {
  const response = await fetch(
    `/api/training-sessions/${sessionId}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status,
      }),
    },
  )

  if (!response.ok) {
    throw new Error(
      `Impossible de modifier la séance (${response.status}).`,
    )
  }

  const data =
    (await response.json()) as TrainingSessionApiResponse

  return mapTrainingSession(data)
}

export interface TrainingActivityCandidate {
  id: string
  provider: string
  providerActivityId: string
  name: string
  sportType: string
  startAtLocal?: string
  movingTimeSeconds?: number
  distanceM?: number
  elevationGainM?: number
  feel?: number

  matchScore: number
  bestMatch: boolean

  sportMatches: boolean

  sportScore: number
  distanceScore?: number
  durationScore?: number
  elevationScore?: number
}

interface TrainingActivityCandidateApiResponse {
  id: string
  provider: string
  provider_activity_id: string
  name: string
  sport_type: string
  start_at_local: string | null
  moving_time_seconds: number | null
  distance_m: number | null
  elevation_gain_m: number | null
  feel: number | null

  match_score: number
  best_match: boolean

  sport_matches: boolean

  sport_score: number
  distance_score: number | null
  duration_score: number | null
  elevation_score: number | null
}

function mapTrainingActivityCandidate(
  data: TrainingActivityCandidateApiResponse,
): TrainingActivityCandidate {
  return {
    id: data.id,
    provider: data.provider,
    providerActivityId: data.provider_activity_id,
    name: data.name,
    sportType: data.sport_type,
    startAtLocal: data.start_at_local ?? undefined,
    movingTimeSeconds:
      data.moving_time_seconds ?? undefined,
    distanceM:
      data.distance_m ?? undefined,
    elevationGainM:
      data.elevation_gain_m ?? undefined,
    feel:
      data.feel ?? undefined,

    matchScore:
      data.match_score,

    bestMatch:
      data.best_match,

    sportMatches:
      data.sport_matches,

    sportScore:
      data.sport_score,

    distanceScore:
      data.distance_score ?? undefined,

    durationScore:
      data.duration_score ?? undefined,

    elevationScore:
      data.elevation_score ?? undefined,
  }
}

export async function fetchTrainingSessionActivityCandidates(
  sessionId: string,
): Promise<TrainingActivityCandidate[]> {
  const response = await fetch(
    `/api/training-sessions/${sessionId}/candidate-activities`,
  )

  if (!response.ok) {
    throw new Error(
      `Impossible de rechercher les activités (${response.status}).`,
    )
  }

  const data =
    (await response.json()) as TrainingActivityCandidateApiResponse[]

  return data.map(mapTrainingActivityCandidate)
}

export interface TrainingEquipmentShoe {
  id: string
  brand?: string
  model: string
  category?: string
  preferred: boolean
}

export interface TrainingEquipmentProposal {
  activityId: string
  activityCategory: string
  selectedShoeId?: string
  shoes: TrainingEquipmentShoe[]
}

interface TrainingEquipmentProposalApiResponse {
  activity_id: string
  activity_category: string
  selected_shoe_id: string | null
  shoes: Array<{
    id: string
    brand: string | null
    model: string
    category: string | null
    preferred: boolean
  }>
}

export async function fetchTrainingEquipmentProposal(
  sessionId: string,
  activityId: string,
): Promise<TrainingEquipmentProposal> {
  const params = new URLSearchParams({
    activity_id: activityId,
  })

  const response = await fetch(
    `/api/training-sessions/${sessionId}`
    + `/equipment-proposal?${params.toString()}`,
  )

  if (!response.ok) {
    throw new Error(
      'Impossible de déterminer '
      + `le matériel (${response.status}).`,
    )
  }

  const data = (
    await response.json()
  ) as TrainingEquipmentProposalApiResponse

  return {
    activityId: data.activity_id,
    activityCategory:
      data.activity_category,
    selectedShoeId:
      data.selected_shoe_id
      ?? undefined,
    shoes: data.shoes.map(
      shoe => ({
        id: shoe.id,
        brand:
          shoe.brand
          ?? undefined,
        model: shoe.model,
        category:
          shoe.category
          ?? undefined,
        preferred: shoe.preferred,
      }),
    ),
  }
}


/** Supprime une séance en plus (hors programme, pas sur une montre). La sortie associée reste dans les Activités. */
export async function deleteTrainingSession(sessionId: string): Promise<void> {
  const response = await fetch(`/api/training-sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail ?? `Impossible de supprimer la séance (${response.status}).`)
  }
}


/** Retire la sortie d'une séance validée : elle redevient à régler, le débrief sera refait. */
export async function reopenTrainingSession(sessionId: string): Promise<TrainingSession> {
  const response = await fetch(`/api/training-sessions/${encodeURIComponent(sessionId)}/reopen`, { method: 'POST' })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail ?? `Impossible de changer la sortie (${response.status}).`)
  }
  return mapTrainingSession((await response.json()) as TrainingSessionApiResponse)
}


export async function updateTrainingSessionActivity(
  sessionId: string,
  activityId: string | null,
): Promise<TrainingSession> {
  const response = await fetch(
    `/api/training-sessions/${sessionId}/activity`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        activity_id: activityId,
      }),
    },
  )

  if (!response.ok) {
    throw new Error(
      `Impossible d'associer l'activité (${response.status}).`,
    )
  }

  const data =
    (await response.json()) as TrainingSessionApiResponse

  return mapTrainingSession(data)
}

export async function createTrainingSession(
  session: TrainingSessionCreate,
): Promise<TrainingSession> {
  const response = await fetch(
    '/api/training-sessions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        date: session.date,
        type: session.type,
        sport_type: session.sportType,
        title: session.title,
        description: session.description,
        duration_minutes: session.durationMinutes,
        distance_km: session.distanceKm ?? null,
        elevation_gain_m:
          session.elevationGainM ?? null,
        intensity: session.intensity,
        heart_rate_zone:
          session.heartRateZone ?? null,
        status: session.status,
        activity_id:
          session.activityId ?? null,
      }),
    },
  )

  if (!response.ok) {
    throw new Error(
      `Impossible de créer la séance (${response.status}).`,
    )
  }

  const data =
    (await response.json()) as TrainingSessionApiResponse

  return mapTrainingSession(data)
}


export async function fetchAvailableTrainingActivities(
  date: string,
): Promise<TrainingAvailableActivity[]> {
  const params = new URLSearchParams({
    date,
  })

  const response = await fetch(
    `/api/training-sessions/available-activities?${params.toString()}`,
  )

  if (!response.ok) {
    throw new Error(
      `Impossible de charger les activités disponibles (${response.status}).`,
    )
  }

  const data =
    (await response.json()) as TrainingAvailableActivityApiResponse[]

  return data.map((activity) => ({
    id: activity.id,
    provider: activity.provider,
    providerActivityId:
      activity.provider_activity_id,
    name: activity.name,
    sportType: activity.sport_type,
    startAtLocal:
      activity.start_at_local ?? undefined,
    movingTimeSeconds:
      activity.moving_time_seconds ?? undefined,
    distanceM:
      activity.distance_m ?? undefined,
    elevationGainM:
      activity.elevation_gain_m ?? undefined,
    trainingLoad:
      activity.training_load ?? undefined,
    feel:
      activity.feel ?? undefined,
  }))
}

export interface SessionExecutionMetric {
  key: string
  label: string

  importance: string
  status: string

  targetMinimum?: number
  targetMaximum?: number
  unit?: string

  actualValue?: number
  delta?: number
  deltaPercent?: number

  message?: string
}


/** Absent des débriefs antérieurs au 12/12/2026. */
export interface RepetitionPace {
  number: number
  seconds: number
  distance_m: number
  /** Secondes par kilomètre. */
  pace: number
  /** Équivalent à plat, quand le relief compte. */
  flat_pace: number | null
  heart_rate: number | null
  status: 'in' | 'slow' | 'fast'
  /** Écart à la cible, en s/km ; 0 dans la cible. */
  gap: number
}


export interface RepetitionReview {
  fastest: number
  slowest: number
  rows: RepetitionPace[]
  summary: string
}


export interface CoachNote {
  status: 'success' | 'partial' | 'missed' | string
  headline: string
  summary?: string
  points: string[]
  // « Ta forme » et « Face à ta course » (débriefs depuis la 1.135.0).
  form?: string
  race?: string
  nextStep?: string
  nextSession?: {
    id: string | null
    date: string
    title: string
    durationMinutes: number | null
  }
}


export interface SessionDebriefInsights {
  // Le mot du coach (débriefs validés depuis la 1.47.0).
  coach?: CoachNote
  context: string[]
  repetitions?: RepetitionReview
  comparison?: string
  nextStep?: string
}


export interface SessionExecutionDebrief {
  id: string

  trainingSessionId: string
  activityId: string

  goalType: string
  overallStatus: string
  technicalStatus?: string

  objective: string

  metrics: SessionExecutionMetric[]

  strengths: string[]
  attentionPoints: string[]

  debriefing: string

  derivedResults: Array<{
    key: string
    value: number
  }>

  analyzedAt: string

  insights?: SessionDebriefInsights
}


interface SessionExecutionMetricApiResponse {
  key: string
  label: string

  importance: string
  status: string

  target_minimum: number | null
  target_maximum: number | null
  unit: string | null

  actual_value: number | null
  delta: number | null
  delta_percent: number | null

  message: string | null
}


interface SessionExecutionDebriefApiResponse {
  id: string

  training_session_id: string
  activity_id: string

  goal_type: string
  overall_status: string
  technical_status: string | null

  objective: string

  metrics: SessionExecutionMetricApiResponse[]

  strengths: string[]
  attention_points: string[]

  debriefing: string

  derived_results: Array<{
    key: string
    value: number
  }>

  analyzed_at: string

  insights?: {
    coach?: {
      status: string
      headline: string
      summary: string | null
      points: string[]
      form?: string | null
      race?: string | null
      next_step: string | null
      next_session: {
        id: string | null
        date: string
        title: string
        duration_minutes: number | null
      } | null
    } | null
    context: string[]
    comparison: string | null
    next_step: string | null
    repetitions?: RepetitionReview | null
  } | null
}


interface TrainingSessionValidationApiResponse {
  session: TrainingSessionApiResponse

  analysis: SessionExecutionDebriefApiResponse
}


export interface TrainingSessionValidationResult {
  session: TrainingSession

  analysis: SessionExecutionDebrief
}


function mapSessionExecutionDebrief(
  data: SessionExecutionDebriefApiResponse,
): SessionExecutionDebrief {
  return {
    id: data.id,

    trainingSessionId:
      data.training_session_id,

    activityId:
      data.activity_id,

    goalType:
      data.goal_type,

    overallStatus:
      data.overall_status,

    technicalStatus:
      data.technical_status ?? undefined,

    objective:
      data.objective,

    metrics:
      data.metrics.map(
        (metric) => ({
          key: metric.key,
          label: metric.label,

          importance:
            metric.importance,

          status:
            metric.status,

          targetMinimum:
            metric.target_minimum
            ?? undefined,

          targetMaximum:
            metric.target_maximum
            ?? undefined,

          unit:
            metric.unit
            ?? undefined,

          actualValue:
            metric.actual_value
            ?? undefined,

          delta:
            metric.delta
            ?? undefined,

          deltaPercent:
            metric.delta_percent
            ?? undefined,

          message:
            metric.message
            ?? undefined,
        }),
      ),

    strengths:
      data.strengths,

    attentionPoints:
      data.attention_points,

    debriefing:
      data.debriefing,

    derivedResults:
      data.derived_results,

    analyzedAt:
      data.analyzed_at,

    insights:
      data.insights
        ? {
            coach: data.insights.coach
              ? {
                  status: data.insights.coach.status,
                  headline: data.insights.coach.headline,
                  summary: data.insights.coach.summary ?? undefined,
                  points: data.insights.coach.points,
                  form: data.insights.coach.form ?? undefined,
                  race: data.insights.coach.race ?? undefined,
                  nextStep: data.insights.coach.next_step ?? undefined,
                  nextSession: data.insights.coach.next_session
                    ? {
                        id: data.insights.coach.next_session.id,
                        date: data.insights.coach.next_session.date,
                        title: data.insights.coach.next_session.title,
                        durationMinutes: data.insights.coach.next_session.duration_minutes,
                      }
                    : undefined,
                }
              : undefined,
            context: data.insights.context,
            comparison: data.insights.comparison ?? undefined,
            nextStep: data.insights.next_step ?? undefined,
            repetitions: data.insights.repetitions ?? undefined,
          }
        : undefined,
  }
}


export async function validateTrainingSession(
  sessionId: string,
  activityId: string,
  shoeId: string | null = null,
): Promise<TrainingSessionValidationResult> {
  const response = await fetch(
    `/api/training-sessions/${sessionId}/validate`,
    {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
      },

      body: JSON.stringify({
        activity_id: activityId,
        shoe_id: shoeId,
      }),
    },
  )

  if (!response.ok) {
    let detail:
      string | undefined

    try {
      const payload = (
        await response.json()
      ) as {
        detail?: string
      }

      detail = payload.detail
    } catch {
      detail = undefined
    }

    throw new Error(
      detail
      ?? (
        'Impossible de valider '
        + `la séance (${response.status}).`
      ),
    )
  }

  const data = (
    await response.json()
  ) as TrainingSessionValidationApiResponse

  return {
    session:
      mapTrainingSession(
        data.session,
      ),

    analysis:
      mapSessionExecutionDebrief(
        data.analysis,
      ),
  }
}


export async function fetchTrainingSessionDebrief(
  sessionId: string,
): Promise<SessionExecutionDebrief | null> {
  const response = await fetch(
    `/api/training-sessions/${sessionId}/debrief`,
  )

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error(
      (
        'Impossible de charger '
        + `le débriefing (${response.status}).`
      ),
    )
  }

  const data = (
    await response.json()
  ) as SessionExecutionDebriefApiResponse

  return mapSessionExecutionDebrief(
    data,
  )
}


async function readApiError(
  response: Response,
  fallback: string,
): Promise<Error> {
  try {
    const payload = (
      await response.json()
    ) as {
      detail?: unknown
    }

    if (
      typeof payload.detail
      === 'string'
    ) {
      return new Error(
        payload.detail,
      )
    }
  } catch {
    // Réponse non JSON : on utilise le fallback.
  }

  return new Error(
    fallback,
  )
}
