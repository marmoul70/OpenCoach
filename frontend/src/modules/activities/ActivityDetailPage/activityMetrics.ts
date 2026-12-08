import type { ActivityDetailResponse } from '../../../core/activities'

export type MetricIcon = 'distance' | 'duration' | 'pace' | 'trend' | 'elevation' | 'heart' | 'power' | 'cadence' | 'calories'

export interface ActivityMetric {
  label: string
  value: string
  icon: MetricIcon
}

export interface ActivityEffort {
  movingPace: string | null
  aerobic: string | null
  anaerobic: string | null
  focus: string | null
  effort: string | null
}

export function collectText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(collectText).filter(Boolean).join('\n')
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>
    if (typeof object.text === 'string') return object.text
    return Object.values(object).map(collectText).filter(Boolean).join('\n')
  }
  return ''
}

function capture(text: string, pattern: RegExp): string | null {
  return text.match(pattern)?.[1]?.trim() ?? null
}

export function formatDuration(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—'
  const total = Math.round(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  return hours > 0
    ? `${hours} h ${String(minutes).padStart(2, '0')} min`
    : `${minutes} min ${String(secs).padStart(2, '0')} s`
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return value.toLocaleString('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function paceFromSpeed(speed: number | null): string | null {
  if (speed == null || speed < 0.5) return null
  const total = Math.round(1000 / speed)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /km`
}

/** Indicateurs clés, lus dans le résumé COROS ou les champs de l'activité. */
export function buildActivityMetrics(detail: ActivityDetailResponse): { metrics: ActivityMetric[]; effort: ActivityEffort } {
  const text = collectText(detail.coros_detail)
  const elevation = capture(text, /Elevation Gain\s*\/\s*Loss\s*:\s*([\d.]+\s*m\s*\/\s*[\d.]+\s*m)/i)
  const elevationParts = elevation?.match(/([\d.]+)\s*m\s*\/\s*([\d.]+)\s*m/i)
  const elevationGain = elevationParts ? Number(elevationParts[1]) : detail.elevation_gain_m
  const elevationLoss = elevationParts ? Number(elevationParts[2]) : detail.elevation_loss_m
  const averagePace = capture(text, /Average Pace\s*:\s*([\d:]+\s*\/km)/i) ?? paceFromSpeed(detail.average_speed_mps)
  const adjustedPace = capture(text, /Adjusted Pace\s*:\s*([\d:]+\s*\/km)/i)
  const bestKm = capture(text, /Best Kilometer\s*:\s*([\d:]+\s*\/km)/i)
  const avgHr = capture(text, /Average Heart Rate\s*:\s*(\d+)\s*bpm/i)
  const maxHr = capture(text, /Max(?:imum)? Heart Rate\s*:\s*(\d+)\s*bpm/i)
  const cadence = capture(text, /Average Cadence\s*:\s*([\d.]+)\s*spm/i)
  const stride = capture(text, /Average Stride Length\s*:\s*([\d.]+)\s*m/i)
  const power = capture(text, /Average Power\s*:\s*([\d.]+)\s*W/i)
  const calories = capture(text, /Calories\s*:\s*(\d+)\s*kcal/i)
  const load = capture(text, /Training Load\s*:\s*([\d.]+)/i)

  const metrics: ActivityMetric[] = [
    { label: 'Distance', value: detail.distance_m != null ? `${formatNumber(detail.distance_m / 1000, 2)} km` : '—', icon: 'distance' },
    { label: 'Durée', value: formatDuration(detail.moving_time_seconds ?? detail.elapsed_time_seconds), icon: 'duration' },
    { label: 'Allure moyenne', value: averagePace ?? '—', icon: 'pace' },
    { label: 'Allure ajustée', value: adjustedPace ?? '—', icon: 'trend' },
    { label: 'Dénivelé +', value: elevationGain != null ? `${formatNumber(elevationGain)} m` : '—', icon: 'elevation' },
    { label: 'Dénivelé −', value: elevationLoss != null ? `${formatNumber(elevationLoss)} m` : '—', icon: 'elevation' },
    { label: 'FC moyenne', value: avgHr ? `${avgHr} bpm` : (detail.average_heart_rate != null ? `${Math.round(detail.average_heart_rate)} bpm` : '—'), icon: 'heart' },
    { label: 'FC maximale', value: maxHr ? `${maxHr} bpm` : (detail.max_heart_rate != null ? `${Math.round(detail.max_heart_rate)} bpm` : '—'), icon: 'heart' },
    { label: 'Puissance', value: power ? `${power} W` : (detail.average_power_w != null ? `${Math.round(detail.average_power_w)} W` : '—'), icon: 'power' },
    { label: 'Cadence', value: cadence ? `${cadence} ppm` : (detail.average_cadence != null ? `${Math.round(detail.average_cadence)} ppm` : '—'), icon: 'cadence' },
    { label: 'Foulée', value: stride ? `${stride} m` : (detail.average_stride_m != null ? `${formatNumber(detail.average_stride_m, 2)} m` : '—'), icon: 'distance' },
    { label: 'Calories', value: calories ? `${calories} kcal` : (detail.calories != null ? `${detail.calories} kcal` : '—'), icon: 'calories' },
    { label: 'Charge', value: load ?? (detail.training_load != null ? formatNumber(detail.training_load) : '—'), icon: 'trend' },
    { label: 'Meilleur km', value: bestKm ?? '—', icon: 'pace' },
  ]

  return {
    metrics: metrics.filter(metric => metric.value !== '—' || ['Distance', 'Durée'].includes(metric.label)),
    effort: {
      movingPace: capture(text, /Moving Average Pace\s*:\s*([\d:]+\s*\/km)/i),
      aerobic: capture(text, /Aerobic TE\s*:\s*([\d.]+)/i),
      anaerobic: capture(text, /Anaerobic TE\s*:\s*([\d.]+)/i),
      focus: capture(text, /Training Focus\s*:\s*([^\r\n]+)/i),
      effort: capture(text, /Perceived Effort\s*:\s*([^\r\n]+)/i),
    },
  }
}
