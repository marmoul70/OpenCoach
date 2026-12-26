import type { ActivityChartPoint } from '../../../core/activities'

import { formatClock, formatPace } from '../ActivityStreams/format'

/** Tronçon du parcours à surligner (montée, meilleur effort…). */
export interface DistanceRange {
  startMeters: number
  endMeters: number
}

export type LaneKey = 'heart-rate' | 'pace' | 'altitude' | 'cadence' | 'power'

export interface Lane {
  key: LaneKey
  label: string
  /** Classe Tailwind de couleur (texte, utilisée via currentColor). */
  color: string
  path: string
  /** Seconde courbe (allure ajustée à la pente), en pointillés. */
  secondaryPath: string
  area: boolean
  range: [number, number]
  format: (value: number | null | undefined) => string
  value: (point: ActivityChartPoint) => number | null | undefined
  secondaryValue?: (point: ActivityChartPoint) => number | null | undefined
}

export interface ChartAxis {
  /** Abscisse de chaque point entre 0 et 1. */
  positions: number[]
  byDistance: boolean
  total: number
}

function bounds(values: number[], robust: boolean): [number, number] | null {
  if (values.length < 2) return null
  const sorted = [...values].sort((a, b) => a - b)
  // Les extrêmes (départ, arrêts) écrasent la courbe : 2e et 98e centiles.
  const low = robust ? sorted[Math.floor((sorted.length - 1) * 0.02)] : sorted[0]
  const high = robust ? sorted[Math.ceil((sorted.length - 1) * 0.98)] : sorted[sorted.length - 1]
  return low === high ? [low - 1, high + 1] : [low, high]
}

/** Abscisses : la distance si elle est connue, sinon le temps. */
export function buildAxis(points: ActivityChartPoint[]): ChartAxis {
  const withDistance = points.filter(point => point.distance_m != null).length
  const byDistance = points.length > 0 && withDistance >= points.length * 0.9
  const raw: number[] = []
  let last = 0
  for (const point of points) {
    const value = byDistance ? point.distance_m ?? last : point.time_seconds
    last = value
    raw.push(value)
  }
  const start = raw[0] ?? 0
  const total = (raw[raw.length - 1] ?? 0) - start
  return {
    positions: raw.map(value => (total > 0 ? (value - start) / total : 0)),
    byDistance,
    total,
  }
}

/**
 * Aire sous une courbe qui peut avoir des trous (capteur muet, flux
 * Intervals.icu à valeurs vides) : chaque morceau est fermé sur la ligne du
 * bas. Fermer le tout d'un coup tirait un trait en diagonale.
 */
export function areaUnderPath(path: string, height: number): string {
  return path
    .split('M')
    .map(piece => piece.trim())
    .filter(Boolean)
    .map(piece => {
      const coords = piece.split('L').map(pair => pair.trim().split(' '))
      const first = coords[0][0]
      const last = coords[coords.length - 1][0]
      return `M${piece} L${last} ${height} L${first} ${height} Z`
    })
    .join(' ')
}

/** Trous enjambés sur l'altitude (valeurs absentes de quelques points). */
const BRIDGE_POINTS = 20

function linePath(
  points: ActivityChartPoint[],
  axis: ChartAxis,
  value: (point: ActivityChartPoint) => number | null | undefined,
  range: [number, number],
  width: number,
  height: number,
  invert: boolean,
  bridge = 0,
): string {
  const [low, high] = range
  const parts: string[] = []
  let drawing = false
  let missing = 0
  points.forEach((point, index) => {
    const raw = value(point)
    if (raw == null) {
      // Un court trou (relief) est enjambé ; un long trou coupe la courbe.
      missing += 1
      if (missing > bridge) drawing = false
      return
    }
    missing = 0
    const ratio = (Math.min(high, Math.max(low, raw)) - low) / (high - low)
    const x = axis.positions[index] * width
    const y = invert ? 2 + ratio * (height - 4) : height - 2 - ratio * (height - 4)
    parts.push(`${drawing ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    drawing = true
  })
  return parts.join(' ')
}

const formatUnit = (unit: string) => (value: number | null | undefined) =>
  value == null || !Number.isFinite(value) ? '—' : `${Math.round(value)} ${unit}`

interface LaneSpec {
  key: LaneKey
  label: string
  color: string
  value: (point: ActivityChartPoint) => number | null | undefined
  secondaryValue?: (point: ActivityChartPoint) => number | null | undefined
  format: (value: number | null | undefined) => string
  invert?: boolean
  area?: boolean
  robust?: boolean
}

const SPECS: LaneSpec[] = [
  { key: 'heart-rate', label: 'FC', color: 'text-[var(--oc-zone-5)]', value: point => point.heart_rate, format: formatUnit('bpm'), robust: true },
  {
    key: 'pace',
    label: 'Allure',
    color: 'text-[var(--oc-accent)]',
    value: point => point.pace_seconds_per_km,
    secondaryValue: point => point.adjusted_pace_seconds_per_km,
    format: formatPace,
    // Plus rapide (moins de secondes) en haut.
    invert: true,
    robust: true,
  },
  { key: 'altitude', label: 'Altitude', color: 'text-[var(--oc-neutral-mark)]', value: point => point.altitude_m, format: formatUnit('m'), area: true },
  { key: 'cadence', label: 'Cadence', color: 'text-[var(--oc-neutral-mark)]', value: point => point.cadence, format: formatUnit('pas/min'), robust: true },
  { key: 'power', label: 'Puissance', color: 'text-[var(--oc-neutral-mark)]', value: point => point.power, format: formatUnit('W'), robust: true },
]

/** Une piste par mesure disponible, toutes sur la même abscisse. */
export function buildLanes(points: ActivityChartPoint[], axis: ChartAxis, width: number, height: number): Lane[] {
  const lanes: Lane[] = []
  for (const spec of SPECS) {
    const values = points.map(spec.value).filter((value): value is number => value != null)
    const secondary = spec.secondaryValue
      ? points.map(spec.secondaryValue).filter((value): value is number => value != null)
      : []
    const range = bounds([...values, ...secondary], spec.robust ?? false)
    if (!range || values.length < 2) continue
    lanes.push({
      key: spec.key,
      label: spec.label,
      color: spec.color,
      path: linePath(points, axis, spec.value, range, width, height, spec.invert ?? false, spec.area ? BRIDGE_POINTS : 0),
      secondaryPath: spec.secondaryValue && secondary.length >= 2
        ? linePath(points, axis, spec.secondaryValue, range, width, height, spec.invert ?? false)
        : '',
      area: spec.area ?? false,
      range,
      format: spec.format,
      value: spec.value,
      secondaryValue: spec.secondaryValue,
    })
  }
  return lanes
}

/** Point le plus proche d'une abscisse (0 à 1). */
export function nearestIndex(axis: ChartAxis, ratio: number): number {
  const { positions } = axis
  if (positions.length === 0) return -1
  let low = 0
  let high = positions.length - 1
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (positions[middle] < ratio) low = middle + 1
    else high = middle
  }
  if (low > 0 && Math.abs(positions[low - 1] - ratio) < Math.abs(positions[low] - ratio)) return low - 1
  return low
}

/** Abscisse (0 à 1) d'une distance en mètres, pour surligner un tronçon. */
export function distanceRatio(points: ActivityChartPoint[], axis: ChartAxis, meters: number): number | null {
  if (!axis.byDistance || axis.total <= 0) return null
  const start = points[0]?.distance_m ?? 0
  return Math.min(1, Math.max(0, (meters - start) / axis.total))
}

export function formatAxisValue(axis: ChartAxis, point: ActivityChartPoint): string {
  if (axis.byDistance && point.distance_m != null) {
    return `${(point.distance_m / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`
  }
  return formatClock(point.time_seconds)
}
