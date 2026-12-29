/**
 * Indicateurs de la carte « Forme du jour » : ce qui fait la note,
 * comparé à la norme de l'athlète (valeur de référence du serveur).
 */

import type { NormScale } from '../../components/charts/NormBar'
import type { CoachReadiness, CoachReadinessSignal } from '../coach/types'

export type TileTone = 'normal' | 'warning' | 'critical'

/** Mot de la forme du jour, le même sur Aujourd'hui, Forme et la page du coach. */
export const READINESS_LABELS: Record<string, string> = {
  high: 'Prêt à t’entraîner',
  good: 'En bonne forme',
  moderate: 'Forme moyenne, reste à l’écoute',
  low: 'Fatigue : écoute-toi',
  very_low: 'Récupération prioritaire',
}

export function readinessLabel(level: string): string {
  return READINESS_LABELS[level] ?? 'Forme du jour'
}

/** Nombre de mesures hors de leur plage (« à surveiller » ou « en alerte »), compté pareil partout. */
export function alertCount(readiness: { warningCount: number, criticalCount: number }): number {
  return readiness.warningCount + readiness.criticalCount
}

/** Phrase du nombre de mesures à surveiller, la même sur toutes les pages. */
export function alertSentence(count: number): string {
  if (count === 0) return 'Mesures dans ta norme.'
  return count === 1 ? 'Un indicateur à surveiller aujourd’hui.' : `${count} indicateurs à surveiller aujourd’hui.`
}

export interface ReadinessTile {
  metric: string
  label: string
  value: string
  unit: string
  note: string | null
  tone: TileTone
  /** Valeur brute et plage habituelle, pour la barre de repère. */
  raw: number
  scale: NormScale | null
}

/** Fraîcheur (CTL − ATL) sous laquelle la fatigue pèse (`training_load.warning_balance`, puis `critical_balance`). */
export const FRESHNESS_WARNING = -10
export const FRESHNESS_CRITICAL = -20

/** Niveau d'une fraîcheur, avec les seuils du coach. */
export function freshnessTone(value: number | null | undefined): TileTone {
  if (value == null) return 'normal'
  if (value <= FRESHNESS_CRITICAL) return 'critical'
  return value <= FRESHNESS_WARNING ? 'warning' : 'normal'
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

/**
 * Plage où la mesure ne pèse pas sur la note (mêmes seuils que le serveur,
 * `thresholds.toml` : VFC −10 %, FC de repos +7 %, sommeil −15 %, score 65,
 * récupération COROS 50 %), et échelle de la barre autour.
 */
function normScale(metric: string, value: number, reference: number | undefined): NormScale | null {
  const around = (low: number, high: number, min: number, max: number): NormScale => ({
    low, high, min: Math.min(min, value), max: Math.max(max, value),
  })
  switch (metric) {
    case 'coros_recovery':
      return { min: 0, max: 100, low: 50, high: 100 }
    case 'sleep_score':
      return { min: Math.min(30, value), max: 100, low: 65, high: 100 }
    case 'hrv':
      return reference ? around(reference * 0.9, reference * 1.25, reference * 0.6, reference * 1.4) : null
    case 'resting_hr':
      return reference ? around(reference * 0.88, reference * 1.07, reference * 0.8, reference * 1.25) : null
    case 'sleep_duration':
      return reference ? around(reference * 0.85, reference * 1.3, reference * 0.5, reference * 1.5) : null
    case 'training_load':
      // Fraîcheur (CTL − ATL) : sous −10, la fatigue pèse sur la note (`training_load.warning_balance`).
      return around(FRESHNESS_WARNING, 25, -30, 30)
    default:
      return null
  }
}

function tile(signal: CoachReadinessSignal, sleepSeconds: number | undefined): ReadinessTile | null {
  const value = signal.currentValue
  if (value == null) return null
  const base = { metric: signal.metric, tone: tone(signal.level), raw: value, scale: normScale(signal.metric, value, signal.referenceValue) }
  switch (signal.metric) {
    case 'coros_recovery':
      return { ...base, label: 'Récup', value: String(Math.round(value)), unit: '%', note: signal.note ?? (value >= 95 ? 'complète' : 'en cours') }
    case 'hrv':
      return { ...base, label: 'VFC nuit', value: String(Math.round(value)), unit: 'ms', note: norm(signal) }
    case 'resting_hr':
      return { ...base, label: 'FC repos', value: String(Math.round(value)), unit: 'bpm', note: norm(signal) }
    case 'sleep_score':
      return { ...base, label: 'Sommeil', value: String(Math.round(value)), unit: '%', note: sleepSeconds ? hours(sleepSeconds) : norm(signal) }
    case 'sleep_duration':
      return { ...base, label: 'Sommeil', value: hours(value), unit: '', note: signal.referenceValue ? `norme ${hours(signal.referenceValue)}` : null }
    case 'training_load':
      return { ...base, label: 'Fraîcheur', value: `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(Math.round(value))}`, unit: '', note: 'ce matin · seuil −10' }
    default:
      return null
  }
}

/**
 * Quatre indicateurs dans un ordre fixe, un seul pour le sommeil ; une mesure hors de
 * sa plage est toujours montrée : la durée de sommeil plutôt que le score si c'est elle
 * qui sort, et la fraîcheur (charge) en cinquième tuile. Sinon la carte annonçait
 * « un indicateur à surveiller » sans dire lequel.
 */
export function readinessTiles(readiness: CoachReadiness): ReadinessTile[] {
  const byMetric = new Map(
    readiness.signals.filter(signal => signal.level !== 'unavailable').map(signal => [signal.metric, signal]),
  )
  const sleepSeconds = byMetric.get('sleep_duration')?.currentValue
  const durationOut = tone(byMetric.get('sleep_duration')?.level ?? 'normal') !== 'normal'
  const scoreOut = tone(byMetric.get('sleep_score')?.level ?? 'normal') !== 'normal'
  const sleepMetric = durationOut && !scoreOut ? 'sleep_duration' : 'sleep_score'
  const tiles: ReadinessTile[] = []
  for (const metric of ORDER) {
    if (metric.startsWith('sleep_') && tiles.some(item => item.label === 'Sommeil')) continue
    if (metric.startsWith('sleep_') && metric !== sleepMetric && byMetric.has(sleepMetric)) continue
    const signal = byMetric.get(metric)
    const built = signal ? tile(signal, sleepSeconds) : null
    if (built) tiles.push(built)
  }
  const kept = tiles.slice(0, 4)
  const load = byMetric.get('training_load')
  const loadTile = load ? tile(load, sleepSeconds) : null
  if (loadTile && loadTile.tone !== 'normal') kept.push(loadTile)
  return kept
}


/** Mesure du score de forme → clé des tendances de la page Forme. */
const TREND_KEYS: Record<string, string> = {
  hrv: 'hrv',
  resting_hr: 'resting_hr',
  sleep_score: 'sleep_score',
  sleep_duration: 'sleep_seconds',
  // La fraîcheur (training_load) n'a pas de tuile de tendance : la page la juge sur ses propres chiffres.
}

/**
 * Niveau du jour de chaque tendance de Forme, d'après le score du serveur (mêmes seuils que
 * le coach) : une tendance hors de la plage s'affiche en orange, sur la page et dans les panneaux.
 */
export function trendTones(readiness: CoachReadiness | null | undefined): Record<string, TileTone> {
  const tones: Record<string, TileTone> = {}
  for (const signal of readiness?.signals ?? []) {
    const key = TREND_KEYS[signal.metric]
    if (key) tones[key] = tone(signal.level)
  }
  return tones
}
