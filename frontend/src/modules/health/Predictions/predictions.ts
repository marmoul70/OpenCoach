/** Règles pures de la carte « Tes temps prédits ». */

import type { PredictionKey, PredictionPoint } from './predictionsApi'

export const DISTANCES: { key: PredictionKey, label: string }[] = [
  { key: '5k', label: '5 km' },
  { key: '10k', label: '10 km' },
  { key: 'half_marathon', label: 'Semi' },
  { key: 'marathon', label: 'Marathon' },
]

/** « 22:40 », « 1:45:48 ». */
export function raceTime(seconds: number): string {
  const total = Math.round(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`
}

/** Écart depuis le premier relevé : « −25 s », « +1 min 05 », « = » sous 3 s. */
export function changeText(seconds: number): string {
  const value = Math.round(Math.abs(seconds))
  if (value < 3) return '='
  const sign = seconds < 0 ? '−' : '+'
  const minutes = Math.floor(value / 60)
  const secs = value % 60
  return minutes ? `${sign}${minutes} min ${String(secs).padStart(2, '0')}` : `${sign}${secs} s`
}

/** Écart en dessous duquel ce n'est que du bruit de la montre (même seuil que le serveur). */
export const NOTEWORTHY: Record<PredictionKey, number> = { '5k': 10, '10k': 20, half_marathon: 45, marathon: 90 }

export function isProgress(key: PredictionKey, change: number | null): boolean {
  return change != null && change <= -NOTEWORTHY[key]
}

/** Échelle de la courbe : au moins 4 fois le seuil, pour qu'un écart de bruit reste plat. */
export function chartDomain(key: PredictionKey, values: number[]): [number, number] {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = Math.max(high - low, NOTEWORTHY[key] * 4)
  const middle = (low + high) / 2
  return [middle - span / 2, middle + span / 2]
}

export interface DistanceSummary {
  key: PredictionKey
  label: string
  current: number
  change: number | null
}

export function summaries(points: PredictionPoint[]): DistanceSummary[] {
  return DISTANCES.flatMap(({ key, label }) => {
    const values = points.map(point => point[key]).filter((value): value is number => value != null)
    if (!values.length) return []
    const current = values[values.length - 1]
    return [{ key, label, current, change: values.length > 1 ? current - values[0] : null }]
  })
}
