import { fromServer, type ApiResponse } from '../api/types'

export interface ActivitySummary {
  id?: string

  provider: string
  provider_activity_id: string

  name: string
  sport_type: string

  start_at: string
  start_at_local?: string | null

  moving_time_seconds?: number | null
  elapsed_time_seconds?: number | null

  distance_m?: number | null
  elevation_gain_m?: number | null
  average_heart_rate?: number | null
  training_load?: number | null
}

/** Vignette d'une sortie : tracé GPS (carré 0–100) ou profil de fréquence cardiaque. */
export interface ActivityPreview {
  track: Array<[number, number]> | null
  heart_rate: number[] | null
}

/** Vignettes indexées par identifiant de sortie (seules les sorties au détail importé). */
export async function fetchActivityPreviews(since?: string | null): Promise<Record<string, ActivityPreview>> {
  const response = await fetch(`/api/activities/previews${sinceQuery(since)}`)
  if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`)
  const body: ApiResponse<'/api/activities/previews'> = await response.json()
  return fromServer<Record<string, ActivityPreview>>(body)
}

/** ``?since=AAAA-MM-JJ`` : seules les sorties de la période sont chargées. */
function sinceQuery(since?: string | null): string {
  return since ? `?since=${encodeURIComponent(since)}` : ''
}

export async function fetchActivities(since?: string | null): Promise<ActivitySummary[]> {
  const response = await fetch(`/api/activities${sinceQuery(since)}`)

  if (!response.ok) {
    const message = await response.text()

    throw new Error(
      message || `Erreur HTTP ${response.status}`,
    )
  }

  return response.json() as Promise<ActivitySummary[]>
}


export interface ActivityDetailResponse {
  id: string
  provider: string
  provider_activity_id: string
  name: string
  sport_type: string
  start_at: string
  start_at_local: string | null
  distance_m: number | null
  elapsed_time_seconds: number | null
  moving_time_seconds: number | null
  elevation_gain_m: number | null
  elevation_loss_m: number | null
  average_heart_rate: number | null
  max_heart_rate: number | null
  average_speed_mps: number | null
  average_power_w: number | null
  average_cadence: number | null
  average_stride_m: number | null
  calories: number | null
  training_load: number | null
  coros_detail: unknown
  coros_record: Record<string, unknown> | null
  detail?: ActivityStreamsView | null
  device_name?: string | null
  training_session?: ActivityLinkedSession | null
  race?: ActivityLinkedRace | null
  coach_analysis?: ActivityCoachAnalysis | null
  navigation?: {
    previous: ActivityNeighbour | null
    next: ActivityNeighbour | null
  }
  equipment?: ActivityEquipment
  climbs?: ActivityClimb[]
  best_efforts?: ActivityBestEfforts
  athlete_feel?: AthleteFeel | null
}

export interface ActivityClimb {
  kind: 'climb' | 'descent'
  start_distance_m: number
  end_distance_m: number
  distance_m: number
  elevation_m: number
  grade_percent: number
  duration_seconds: number
  pace_seconds_per_km: number | null
  adjusted_pace_seconds_per_km: number | null
  vertical_speed_m_per_hour: number | null
  average_heart_rate: number | null
}

export interface ActivityDistanceEffort {
  label: string
  distance_m: number
  duration_seconds: number
  pace_seconds_per_km: number
  start_distance_m: number
  average_heart_rate: number | null
}

export interface ActivityPowerEffort {
  label: string
  duration_seconds: number
  watts: number
}

export interface ActivityBestEfforts {
  distances: ActivityDistanceEffort[]
  power: ActivityPowerEffort[]
}

/** Ressenti noté par l'athlète : 1 (très facile, en forme) à 5 (épuisé). */
export interface AthleteFeel {
  source: 'coros' | 'intervals'
  level: number | null
  label: string
  raw: string
}

export interface ActivityShoe {
  id: string
  model: string
  brand: string | null
  category: string | null
  distance_km: number
  active: boolean
}

export interface ActivityEquipment {
  shoe: ActivityShoe | null
  shoe_options: ActivityShoe[]
  shoe_editable: boolean
  watch: string | null
}

export interface ActivityWeather {
  temperature_c: number | null
  temperature_min_c: number | null
  temperature_max_c: number | null
  apparent_temperature_c: number | null
  humidity_percent: number | null
  precipitation_mm: number | null
  wind_speed_kmh: number | null
  wind_direction_deg: number | null
  weather_code: number | null
}

export interface ActivityWeatherResponse {
  available: boolean
  location: 'gps' | 'profile' | null
  weather: ActivityWeather | null
}

async function readError(response: Response): Promise<string> {
  try {
    const payload = await response.json() as { detail?: unknown }
    if (typeof payload.detail === 'string') return payload.detail
  } catch {
    // Réponse non JSON.
  }
  return `Erreur HTTP ${response.status}`
}

export async function fetchActivityWeather(activityId: string): Promise<ActivityWeatherResponse> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/weather`)
  if (!response.ok) throw new Error(await readError(response))
  const body: ApiResponse<'/api/activities/{activity_id}/weather'> = await response.json()
  return fromServer<ActivityWeatherResponse>(body)
}

export async function updateActivityShoe(activityId: string, shoeId: string | null): Promise<ActivityEquipment> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/shoe`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shoe_id: shoeId }),
  })
  if (!response.ok) throw new Error(await readError(response))
  const body: ApiResponse<'/api/activities/{activity_id}/shoe', 'put'> = await response.json()
  return fromServer<ActivityEquipment>(body)
}

export interface ActivityLinkedSession {
  id: string
  title: string
  type: string
  date: string
  status: string
}

/** Course à laquelle la sortie est associée. */
export interface ActivityLinkedRace {
  id: string
  name: string
  date: string
  status: string
}

export interface ActivityCoachAnalysis {
  summary: string
  observations: string[]
  advice: string[]
  metrics: Record<string, number | null>
}

export interface ActivityNeighbour {
  provider: string
  provider_activity_id: string
  name: string
}

export interface ActivityLap {
  label: string | null
  type: string | null
  distance_m: number | null
  moving_time_seconds: number | null
  elapsed_time_seconds: number | null
  average_speed_mps: number | null
  average_heart_rate: number | null
  max_heart_rate: number | null
  average_cadence: number | null
  elevation_gain_m: number | null
}

export interface HeartRateZoneTime {
  zone: string
  min_bpm: number | null
  max_bpm: number
  seconds: number
  percent: number
}

export interface ActivityChartPoint {
  time_seconds: number
  distance_m: number | null
  altitude_m?: number | null
  latitude?: number | null
  longitude?: number | null
  heart_rate: number | null
  pace_seconds_per_km: number | null
  adjusted_pace_seconds_per_km?: number | null
  cadence?: number | null
  power?: number | null
}

export interface ActivityStreamsView {
  available: boolean
  laps: ActivityLap[]
  heart_rate_zones: HeartRateZoneTime[]
  chart: ActivityChartPoint[]
}

export async function fetchActivityDetail(
  provider: string,
  providerActivityId: string,
): Promise<ActivityDetailResponse> {
  const response = await fetch(
    `/api/activities/provider/${encodeURIComponent(provider)}/${encodeURIComponent(providerActivityId)}/detail`,
  )

  if (!response.ok) {
    const message = await response.text()
    throw new Error(message || `Erreur HTTP ${response.status}`)
  }

  const body: ApiResponse<'/api/activities/provider/{provider}/{provider_activity_id}/detail'> = await response.json()
  return fromServer<ActivityDetailResponse>(body)
}

/** Même fiche, à partir de l'identifiant OpenCoach de la sortie. */
export async function fetchActivityDetailById(activityId: string): Promise<ActivityDetailResponse> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/detail`)
  if (!response.ok) throw new Error('Impossible de charger la sortie.')
  const body: ApiResponse<'/api/activities/{activity_id}/detail'> = await response.json()
  return fromServer<ActivityDetailResponse>(body)
}


/** Récupère à la demande le détail COROS (fichier de la montre) d'une sortie. */
/** Complète une sortie avec le fichier exporté de la montre (FIT, GPX ou TCX). */
export async function uploadActivityDetailFile(activityId: string, file: File): Promise<void> {
  const response = await fetch(
    `/api/activities/${encodeURIComponent(activityId)}/detail/upload?file_name=${encodeURIComponent(file.name)}`,
    { method: 'POST', body: file },
  )
  if (!response.ok) {
    let message = 'Import impossible pour le moment.'
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // réponse sans JSON : message par défaut
    }
    throw new Error(message)
  }
}

export async function requestActivityDetailImport(activityId: string): Promise<void> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/detail/fetch`, { method: 'POST' })
  if (!response.ok) {
    let message = 'Récupération impossible pour le moment.'
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // réponse sans JSON : message par défaut
    }
    throw new Error(message)
  }
}

export interface FitImportResult {
  activity_id: string
  provider: string
  provider_activity_id: string
  name: string
  created: boolean
  linked_race: boolean
  message: string
}

/** Importe une sortie depuis un fichier FIT (export Strava…), liée ou non à une course. */
export async function importFitActivity(file: File, raceId?: string): Promise<FitImportResult> {
  const params = new URLSearchParams({ file_name: file.name.slice(0, 255) })
  if (raceId) params.set('race_id', raceId)
  const response = await fetch(`/api/activities/import-fit?${params.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  })
  if (!response.ok) {
    let message = 'Import du fichier FIT impossible.'
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // réponse sans JSON : message par défaut
    }
    throw new Error(message)
  }
  const body: ApiResponse<'/api/activities/import-fit', 'post'> = await response.json()
  return fromServer<FitImportResult>(body)
}

/** Envoie une sortie lue dans une archive Strava (FIT, GPX ou TCX, éventuellement .gz). */
export async function importArchiveActivity(
  content: Uint8Array,
  fileName: string,
  metadata: { name?: string; sport?: string },
): Promise<FitImportResult> {
  const params = new URLSearchParams({ file_name: fileName.slice(0, 255), archive: 'true' })
  if (metadata.name) params.set('name', metadata.name.slice(0, 200))
  if (metadata.sport) params.set('sport', metadata.sport.slice(0, 100))
  const response = await fetch(`/api/activities/import-fit?${params.toString()}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: new Blob([content as BlobPart]),
  })
  if (!response.ok) {
    let message = `Fichier refusé (${response.status}).`
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // réponse sans JSON : message par défaut
    }
    throw new Error(message)
  }
  const body: ApiResponse<'/api/activities/import-fit', 'post'> = await response.json()
  return fromServer<FitImportResult>(body)
}

export async function updateActivitySport(activityId: string, sportType: string): Promise<{ sport_type: string }> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/sport`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sport_type: sportType }),
  })
  if (!response.ok) throw new Error(await readError(response))
  const body: ApiResponse<'/api/activities/{activity_id}/sport', 'put'> = await response.json()
  return body
}

export async function updateActivityName(activityId: string, name: string): Promise<{ name: string }> {
  const response = await fetch(`/api/activities/${encodeURIComponent(activityId)}/name`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) throw new Error(await readError(response))
  const body: ApiResponse<'/api/activities/{activity_id}/name', 'put'> = await response.json()
  return body
}
