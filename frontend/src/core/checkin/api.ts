import { clearPendingCheckIn, flushPendingCheckIn, isNetworkFailure, localDay, queueCheckIn } from './offlineQueue'

import { CHECKIN_SAVED_EVENT } from './colors'

export type PainArea =
  | 'head'
  | 'neck'
  | 'shoulder'
  | 'back'
  | 'lower_back'
  | 'hip'
  | 'groin'
  | 'thigh'
  | 'knee'
  | 'calf'
  | 'shin'
  | 'ankle'
  | 'achilles'
  | 'foot'
  | 'other'

export type BodySide =
  | 'left'
  | 'right'
  | 'both'
  | 'center'
  | 'not_applicable'

export interface PainLocation {
  area: PainArea
  side: BodySide
}

export interface DailyCheckIn {
  id: string
  date: string
  energy_rating: number
  pain_wellness_rating: number
  illness: boolean
  unavailable: boolean
  pain_locations: PainLocation[]
  note: string | null
}

export interface AdaptationProposal {
  id: string
  checkin_id: string
  reason: string
  recommendation: string
  decision:
    | 'pending'
    | 'accepted'
    | 'declined'
  awaiting_athlete_decision: boolean
  adaptation_authorized: boolean
}

export interface PlannedSession {
  id: string
  title: string
  duration_minutes: number
}

/** Séance du jour, ressenti noté ou non. */
export interface TodaySession extends PlannedSession {
  done: boolean
}

export interface DailyCheckInState {
  checkin: DailyCheckIn
  /** Séances encore à faire aujourd'hui. */
  planned_sessions: PlannedSession[]
  adaptation: AdaptationProposal | null
  /** Noté sans réseau : gardé sur le téléphone, pas encore reçu par le coach. */
  pending?: boolean
}

export interface SaveDailyCheckInPayload {
  energy_rating: number
  pain_wellness_rating: number
  illness: boolean
  unavailable: boolean
  pain_locations: PainLocation[]
  note: string | null
}

async function apiError(
  response: Response,
): Promise<Error> {
  let detail =
    `Erreur HTTP ${response.status}`

  try {
    const body =
      await response.json() as {
        detail?: string
      }

    if (body.detail) {
      detail = body.detail
    }
  } catch {
    // Réponse non JSON.
  }

  return new Error(
    detail,
  )
}

export async function fetchTodaySessions(): Promise<TodaySession[]> {
  const response = await fetch('/api/coach/check-in/today/sessions')
  if (!response.ok) throw await apiError(response)
  return await response.json() as TodaySession[]
}

export async function fetchTodayCheckIn(): Promise<
  DailyCheckInState | null
> {
  const response = await fetch(
    '/api/coach/check-in/today',
  )

  if (
    response.status === 404
  ) {
    return null
  }

  if (!response.ok) {
    throw await apiError(
      response,
    )
  }

  return response.json() as Promise<DailyCheckInState>
}

export async function saveDailyCheckIn(
  payload: SaveDailyCheckInPayload,
): Promise<DailyCheckInState> {
  let response: Response
  try {
    response = await fetch(
      '/api/coach/check-in',
      {
        method: 'POST',
        headers: {
          'Content-Type':
            'application/json',
        },
        body: JSON.stringify(
          payload,
        ),
      },
    )
  } catch (error) {
    // Pas de réseau : la note attend sur le téléphone et part dès son retour.
    if (!isNetworkFailure(error)) throw error
    queueCheckIn(payload)
    window.dispatchEvent(new Event(CHECKIN_SAVED_EVENT))
    return {
      checkin: { id: 'pending', date: localDay(), ...payload },
      planned_sessions: [],
      adaptation: null,
      pending: true,
    }
  }

  if (!response.ok) {
    throw await apiError(
      response,
    )
  }

  const state = await response.json() as DailyCheckInState
  // Envoyée en ligne : une ancienne note en attente n'a plus lieu d'être.
  clearPendingCheckIn()
  window.dispatchEvent(new Event(CHECKIN_SAVED_EVENT))
  return state
}

/** À lancer au démarrage et au retour du réseau. */
export function sendPendingCheckIn(): Promise<boolean> {
  return flushPendingCheckIn(payload => saveDailyCheckIn(payload).then(state => {
    if (state.pending) throw new Error('toujours hors ligne')
    return state
  }))
}

export async function declineDailyAdaptation(
  checkinId: string,
): Promise<AdaptationProposal> {
  const response = await fetch(
    (
      '/api/coach/check-in/'
      + `${checkinId}`
      + '/adaptation/decline'
    ),
    {
      method: 'POST',
    },
  )

  if (!response.ok) {
    throw await apiError(
      response,
    )
  }

  return response.json() as Promise<AdaptationProposal>
}

export interface CheckInHistoryDay {
  day: string
  energy_rating: number | null
  pain_wellness_rating: number | null
  illness: boolean
  unavailable: boolean
}

/** Ressenti des derniers jours, du plus ancien à aujourd'hui. */
export async function fetchCheckInHistory(days = 7): Promise<CheckInHistoryDay[]> {
  const response = await fetch(`/api/coach/check-in/history?days=${days}`)
  if (!response.ok) throw await apiError(response)
  return response.json() as Promise<CheckInHistoryDay[]>
}
