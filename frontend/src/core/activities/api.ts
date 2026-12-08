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
}

export async function fetchActivities(): Promise<ActivitySummary[]> {
  const response = await fetch('/api/activities')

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
  coach_analysis?: ActivityCoachAnalysis | null
  navigation?: {
    previous: ActivityNeighbour | null
    next: ActivityNeighbour | null
  }
}

export interface ActivityLinkedSession {
  id: string
  title: string
  type: string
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
  heart_rate: number | null
  pace_seconds_per_km: number | null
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

  return response.json() as Promise<ActivityDetailResponse>
}
