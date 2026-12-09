/**
 * Indicateurs de la carte « Forme du jour » : ce qui fait la note,
 * comparé à la norme de l'athlète (valeur de référence du serveur).
 */

import type { CoachReadiness, CoachReadinessSignal } from '../coach/types'

export type TileTone = 'normal' | 'warning' | 'critical'

export interface ReadinessTile {
  metric: string
  label: string
  value: string
  unit: string
  note: string | null
  tone: TileTone
}

const ORDER = ['coros_recovery', 'hrv', 'resting_hr', 'sleep_score', 'sleep_duration'] as const

function hours(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

function tone(level: string): TileTone {
  return level === 'critical' ? 'critical' : level === 'warning' ? 'warning' : 'normal'
}

function norm(signal: CoachReadinessSignal): string | null {
  return signal.referenceValue != null ? `norme ${Math.round(signal.referenceValue)}` : null
}

function tile(signal: CoachReadinessSignal, sleepSeconds: number | undefined): ReadinessTile | null {
  const value = signal.currentValue
  if (value == null) return null
  const base = { metric: signal.metric, tone: tone(signal.level) }
  switch (signal.metric) {
    case 'coros_recovery':
      return { ...base, label: 'Récup', value: String(Math.round(value)), unit: '%', note: value >= 95 ? 'complète' : 'en cours' }
    case 'hrv':
      return { ...base, label: 'VFC nuit', value: String(Math.round(value)), unit: 'ms', note: norm(signal) }
    case 'resting_hr':
      return { ...base, label: 'FC repos', value: String(Math.round(value)), unit: 'bpm', note: norm(signal) }
    case 'sleep_score':
      return { ...base, label: 'Sommeil', value: String(Math.round(value)), unit: '/100', note: sleepSeconds ? hours(sleepSeconds) : norm(signal) }
    case 'sleep_duration':
      return { ...base, label: 'Sommeil', value: hours(value), unit: '', note: signal.referenceValue ? `norme ${hours(signal.referenceValue)}` : null }
    default:
      return null
  }
}

/** Quatre indicateurs au plus, dans un ordre fixe ; un seul pour le sommeil. */
export function readinessTiles(readiness: CoachReadiness): ReadinessTile[] {
  const byMetric = new Map(
    readiness.signals.filter(signal => signal.level !== 'unavailable').map(signal => [signal.metric, signal]),
  )
  const sleepSeconds = byMetric.get('sleep_duration')?.currentValue
  const tiles: ReadinessTile[] = []
  for (const metric of ORDER) {
    if (metric === 'sleep_duration' && tiles.some(item => item.label === 'Sommeil')) continue
    const signal = byMetric.get(metric)
    const built = signal ? tile(signal, sleepSeconds) : null
    if (built) tiles.push(built)
  }
  return tiles.slice(0, 4)
}
