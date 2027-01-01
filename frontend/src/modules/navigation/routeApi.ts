/** Parcours de la page Navigation : lecture, enregistrement, GPX, tronçons. */

import type { ApiResponse } from '../../core/api/types'

/** [latitude, longitude, altitude] */
export type TrackPoint = [number, number, number | null]
export type Position = [number, number]
/** Chemins et routes mêlés, ou route seulement. */
export type Surface = 'trail' | 'road'
export type LegMode = Surface | 'straight' | 'import'

export interface RouteLeg {
  mode: LegMode
  points: TrackPoint[]
}

export interface RouteWaypoint {
  name: string
  latitude: number
  longitude: number
}

export interface RouteDraft {
  name: string
  anchors: Position[]
  legs: RouteLeg[]
  waypoints: RouteWaypoint[]
}

export interface RouteSummary {
  id: string
  name: string
  distance_km: number
  elevation_gain_m: number | null
  elevation_loss_m: number | null
  preview: Position[]
  updated_at: string
}

export type SavedRoute = RouteSummary & RouteDraft


export interface SessionTarget {
  session_id: string
  date: string
  title: string
  duration_minutes: number
  distance_km: number
  elevation_gain_m: number
  /** Faux : D+ habituel de l'athlète, la séance n'en fixe pas. */
  elevation_planned: boolean
}

export interface RouteSuggestion {
  distance_km: number
  elevation_gain_m: number | null
  elevation_loss_m: number | null
  estimated_minutes: number
  /** Part goudronnée ou pavée ; le reste est en chemins. */
  paved_percent: number | null
  within_tolerance: boolean
  preview: Position[]
  anchors: Position[]
  legs: RouteLeg[]
}

export interface SuggestionJob {
  id: string
  distance_km: number
  elevation_gain_m: number
  tolerance_percent: number
  surface: Surface
  done: boolean
  percent: number
  problem: string | null
  suggestions: RouteSuggestion[]
}

export interface Place {
  label: string
  position: Position
}


async function request(url: string, fallback: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (response.ok) return response
  let message = fallback
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') message = body.detail
  } catch {
    // Réponse sans message : on garde le texte par défaut.
  }
  throw new Error(message)
}

export async function fetchRoutes(): Promise<RouteSummary[]> {
  return (await request('/api/routes', 'Impossible de charger tes parcours.')).json()
}

export async function fetchRoute(id: string): Promise<SavedRoute> {
  return (await request(`/api/routes/${encodeURIComponent(id)}`, 'Impossible de charger ce parcours.')).json()
}

export async function saveRoute(id: string | null, draft: RouteDraft): Promise<SavedRoute> {
  const response = await request(id ? `/api/routes/${id}` : '/api/routes', 'Impossible d’enregistrer le parcours.', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
  return response.json()
}

export async function deleteRoute(id: string): Promise<void> {
  await request(`/api/routes/${id}`, 'Impossible de supprimer le parcours.', { method: 'DELETE' })
}

/** Rend un GPX modifiable ; rien n'est encore enregistré. */
export async function importGpx(file: File): Promise<RouteDraft> {
  const response = await request('/api/routes/import', 'Impossible de lire ce fichier GPX.', {
    method: 'POST',
    headers: { 'Content-Type': 'application/gpx+xml' },
    body: file,
  })
  return response.json()
}

export interface GpxFile {
  blob: Blob
  fileName: string
}

export async function fetchGpx(id: string): Promise<GpxFile> {
  return gpxFile(await request(`/api/routes/${id}/gpx`, 'Impossible d’exporter le parcours.'))
}

/** Trace complète d'une sortie : heure, altitude, FC, cadence, puissance. */
export async function fetchActivityGpx(activityId: string): Promise<GpxFile> {
  return gpxFile(await request(`/api/activities/${encodeURIComponent(activityId)}/gpx`, 'Impossible de créer le GPX.'))
}

/** Range la trace d'une sortie dans « Mes parcours », une seule fois. */
export async function saveActivityRoute(activityId: string): Promise<ApiResponse<'/api/activities/{activity_id}/route', 'post'>> {
  return (await request(`/api/activities/${encodeURIComponent(activityId)}/route`, 'Impossible de ranger ce parcours.', { method: 'POST' })).json()
}

async function gpxFile(response: Response): Promise<GpxFile> {
  const fileName = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'parcours.gpx'
  return { blob: new Blob([await response.arrayBuffer()], { type: 'application/gpx+xml' }), fileName }
}

export async function fetchLeg(
  start: Position,
  end: Position,
  mode: Surface | 'straight',
): Promise<{ points: TrackPoint[], problem: string | null }> {
  const query = new URLSearchParams({ start: start.join(','), end: end.join(','), mode })
  return (await request(`/api/routes/leg?${query}`, 'Le calcul d’itinéraire ne répond pas.')).json()
}

/** Adresses et communes de France, les plus proches d'abord. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const response = await request(`/api/routes/places?${new URLSearchParams({ q: query })}`, 'La recherche d’adresse ne répond pas.', { signal })
  const places = await response.json() as { label: string, latitude: number, longitude: number }[]
  return places.map(place => ({ label: place.label, position: [place.latitude, place.longitude] }))
}

export async function fetchSessionTargets(): Promise<SessionTarget[]> {
  return (await request('/api/routes/session-targets', 'Impossible de lire tes séances.')).json()
}

export async function startSuggestions(start: Position, distanceKm: number, elevationGainM: number, tolerancePercent: number, surface: Surface): Promise<SuggestionJob> {
  const response = await request('/api/routes/suggestions', 'Impossible de lancer la recherche.', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, distance_km: distanceKm, elevation_gain_m: elevationGainM, tolerance_percent: tolerancePercent, surface }),
  })
  return response.json()
}

export async function fetchSuggestions(id: string): Promise<SuggestionJob> {
  return (await request(`/api/routes/suggestions/${encodeURIComponent(id)}`, 'La recherche n’est plus disponible.')).json()
}
