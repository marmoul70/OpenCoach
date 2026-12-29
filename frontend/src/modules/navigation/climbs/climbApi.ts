/** « Trouver une pente » : recherche, cible d'une séance, parcours vers une pente. */

import type { RouteDraft, Position } from '../routeApi'
import type { ValidationStep } from './validationSteps'

/** [latitude, longitude, altitude] */
export type ClimbPoint = [number, number, number]

export interface Climb {
  points: ClimbPoint[]
  length_m: number
  gain_m: number
  avg_grade: number
  max_grade: number
  /** Tes sorties passées par là ; 0 = trouvée sur la carte en ligne. */
  runs: number
  name: string | null
  distance_m: number
}

export interface ClimbSearch {
  climbs: Climb[]
  /** La carte en ligne a été consultée. */
  online: boolean
  problem: string | null
}

export interface LengthEstimate {
  meters: number
  speed_kmh: number
  grade: number
  work_seconds: number | null
  return_seconds: number
  recovery_seconds: number | null
  note: string
}

export interface ClimbTarget {
  session_id: string
  date: string
  title: string
  downhill: boolean
  low: number
  high: number
  min_length_m: number
  repetitions: number | null
  /** Séance encore à faire : seule celle-ci peut être faite sur une côte et validée. */
  to_do: boolean
  estimate: LengthEstimate | null
}

export interface SearchParams {
  center: Position
  radius: number
  low: number
  high: number
  minLength: number
  downhill: boolean
  /** true : chercher aussi sur la carte en ligne ; absent : seulement si besoin. */
  online?: boolean
}

async function request<T>(url: string, fallback: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: 'include', ...init })
  if (!response.ok) {
    let message = fallback
    try {
      const body = await response.json() as { detail?: unknown }
      if (typeof body.detail === 'string') message = body.detail
    } catch {
      // Réponse sans message : on garde le texte par défaut.
    }
    throw new Error(message)
  }
  return response.json() as Promise<T>
}

export function searchClimbs(params: SearchParams): Promise<ClimbSearch> {
  const query = new URLSearchParams({
    lat: String(params.center[0]),
    lon: String(params.center[1]),
    radius: String(params.radius),
    low: String(params.low),
    high: String(params.high),
    min_length: String(params.minLength),
    downhill: String(params.downhill),
  })
  if (params.online) query.set('online', 'true')
  return request(`/api/climbs?${query}`, 'Recherche impossible pour l’instant.')
}

export function fetchClimbTarget(sessionId: string): Promise<ClimbTarget> {
  return request(`/api/climbs/session/${encodeURIComponent(sessionId)}`, 'Séance introuvable.')
}

export function climbRoute(start: Position, points: ClimbPoint[], name: string): Promise<RouteDraft> {
  return request('/api/climbs/route', 'Parcours impossible à préparer.', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, points, name }),
  })
}

export interface WorkoutPlan {
  repetitions: number
  rep_m: number
  climb_m: number
  work_seconds: number
  rest_seconds: number
  approach_m: number
  approach_seconds: number
  warmup_seconds: number | null
  back_m: number
  back_seconds: number
  after_seconds: number | null
  total_seconds: number
  planned_seconds: number | null
  notes: string[]
  /** Pas d'itinéraire trouvé : trajets en ligne droite, à retoucher. */
  straight: boolean
  /** L'aller ou le retour fait un détour pour durer le temps prévu. */
  approach_detour: boolean
  back_detour: boolean
  warmup_minutes: number | null
  /** Côte trop loin pour l'échauffement prévu : échauffement à proposer. */
  warmup_needed_minutes: number | null
}

export interface ClimbWorkout {
  draft: RouteDraft
  plan: WorkoutPlan
}

/** La séance sur cette côte, depuis le lieu choisi : aller, répétitions, retour au même lieu. */
export function climbWorkout(sessionId: string, start: Position, climb: Climb, name: string): Promise<ClimbWorkout> {
  return request('/api/climbs/workout', 'Séance impossible à préparer sur cette côte.', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, start, points: climb.points, name, climb_length_m: climb.length_m }),
  })
}

export interface AppliedWorkout {
  ok: boolean
  route_id: string | null
  duration_minutes: number
  steps: ValidationStep[]
}

/**
 * Une seule action : échauffement allongé si besoin, parcours enregistré et associé à la séance,
 * séance et GPX envoyés à la montre si elle a déjà la séance (sinon la veille à 20 h).
 */
export function applyWorkout(sessionId: string, start: Position, climb: Climb, name: string, warmupMinutes: number | null): Promise<AppliedWorkout> {
  return request(`/api/climbs/session/${encodeURIComponent(sessionId)}/apply`, 'Séance impossible à valider.', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, points: climb.points, name, climb_length_m: climb.length_m, warmup_minutes: warmupMinutes }),
  })
}
