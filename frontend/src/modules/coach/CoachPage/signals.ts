/** Une tuile par mesure de « Pourquoi cette décision ? » : valeur du jour, repère, état. Règles pures. */

import type { CoachReadinessSignal } from '../types'
import { humanizeReadinessMetric } from './utils'

export interface SignalTile {
  key: string
  label: string
  value: string
  /** Repère sous la valeur : ta norme, ou ce que mesure le chiffre. */
  detail: string
  ok: boolean
  level: string
  reason: string
}

const number = (value: number, digits = 0) =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: digits }).replace('-', '−')

function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

const SHORT_LABELS: Record<string, string> = {
  resting_hr: 'FC au repos',
  sleep_duration: 'Sommeil',
  // Mêmes noms que les tuiles « Forme du jour » d'Aujourd'hui.
  training_load: 'Fraîcheur',
}

function figures(signal: CoachReadinessSignal): { value: string, detail: string } | null {
  const current = signal.currentValue
  const reference = signal.referenceValue
  if (current === undefined || current === null) return null
  const norm = (text: string) => (reference === undefined || reference === null ? '' : `ta norme : ${text}`)
  switch (signal.metric) {
    case 'coros_recovery': return { value: `${number(current)} %`, detail: signal.note ? `mesurée ${signal.note}` : 'mesurée par la montre' }
    case 'hrv': return { value: `${number(current)} ms`, detail: norm(`${number(reference ?? 0)} ms`) }
    case 'resting_hr': return { value: `${number(current)} bpm`, detail: norm(`${number(reference ?? 0)} bpm`) }
    case 'sleep_duration': return { value: duration(current), detail: norm(duration(reference ?? 0)) }
    case 'sleep_score': return { value: `${number(current)} %`, detail: norm(`${number(reference ?? 0)} %`) }
    case 'training_load': return { value: `${current > 0 ? '+' : ''}${number(Math.round(current))}`, detail: 'ce matin, avant ta séance · seuil −10' }
    default: return null
  }
}

export function signalTiles(signals: CoachReadinessSignal[]): SignalTile[] {
  return signals.map((signal, index) => {
    const shown = figures(signal)
    return {
      key: `${signal.metric}-${index}`,
      label: SHORT_LABELS[signal.metric] ?? humanizeReadinessMetric(signal.metric),
      value: shown?.value ?? '',
      detail: shown?.detail || (shown ? '' : signal.reason),
      ok: signal.level === 'normal',
      level: signal.level,
      reason: signal.reason,
    }
  })
}

/** Ligne au-dessus des tuiles : « 5 sur 6 dans la norme ». */
export function greenCount(tiles: SignalTile[]): string {
  const ok = tiles.filter(tile => tile.ok).length
  return `${ok} sur ${tiles.length} dans la norme`
}
