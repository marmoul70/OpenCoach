/** Repères d'une étape : le principal (celui de la montre) et les autres. */

import type { Zone } from '../../today/zones'
import { parseZoneLabel } from '../../today/zones'
import type { SessionGuidanceIntensityTarget, SessionGuidanceStep } from '../sessionGuidanceApi'

export interface Reading {
  kind: 'pace' | 'heart_rate' | 'rpe'
  /** « 4:39–4:49 », « 145–153 », « 7 à 8 » */
  value: string
  /** « /km », « bpm », « sur 10 » */
  unit: string
}

const decimal = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

export function clock(seconds: number): string {
  const total = Math.round(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function range(low: string, high: string, between = '–'): string {
  return low === high ? low : `${low}${between}${high}`
}

function targetOf(step: SessionGuidanceStep, test: (target: SessionGuidanceIntensityTarget) => boolean) {
  return step.intensity_targets.find(test)
}

function paceOf(step: SessionGuidanceStep): Reading | null {
  const target = targetOf(step, item => Boolean(item.pace_fastest_seconds_per_km && item.pace_slowest_seconds_per_km))
  return target
    ? { kind: 'pace', value: range(clock(target.pace_fastest_seconds_per_km!), clock(target.pace_slowest_seconds_per_km!)), unit: '/km' }
    : null
}

function heartRateOf(step: SessionGuidanceStep): Reading | null {
  const target = targetOf(step, item => item.reference === 'heart_rate')
  if (!target) return null
  // Zone 1 comprise : seul le haut compte, la montre n'alerte pas en dessous.
  const value = /Z1/i.test(target.label)
    ? `moins de ${Math.round(target.maximum)}`
    : range(String(Math.round(target.minimum)), String(Math.round(target.maximum)))
  return { kind: 'heart_rate', value, unit: 'bpm' }
}

function effortOf(step: SessionGuidanceStep): Reading | null {
  const target = targetOf(step, item => item.reference === 'rpe')
  return target
    ? { kind: 'rpe', value: range(decimal(target.minimum), decimal(target.maximum), ' à '), unit: 'sur 10' }
    : null
}

const READERS = { pace: paceOf, heart_rate: heartRateOf, rpe: effortOf }
const FALLBACK = ['heart_rate', 'pace', 'rpe'] as const

/** Repère à suivre ; à défaut du repère prévu, le premier disponible. */
export function mainReading(step: SessionGuidanceStep): Reading | null {
  const wanted = step.guide ? READERS[step.guide](step) : null
  if (wanted) return wanted
  for (const kind of FALLBACK) {
    const reading = READERS[kind](step)
    if (reading) return reading
  }
  return null
}

/** Deuxième repère, rappelé en petit sous le travail : FC si on suit l'allure, et l'inverse. */
export function secondReading(step: SessionGuidanceStep): Reading | null {
  const main = mainReading(step)
  if (main?.kind === 'pace') return heartRateOf(step)
  return main?.kind === 'heart_rate' ? paceOf(step) : null
}

/** Parcours vallonné prescrit dans la consigne. */
export function isHilly(step: SessionGuidanceStep): boolean {
  return /\d+ m de D\+/.test(step.description)
}

export const READING_LABELS = { pace: 'Allure', heart_rate: 'Fréquence cardiaque', rpe: 'Effort ressenti' }

/** Tous les repères sauf le principal, pour le panneau d'une étape. */
export function otherReadings(step: SessionGuidanceStep): { label: string, value: string }[] {
  const main = mainReading(step)
  const rows = FALLBACK
    .filter(kind => kind !== main?.kind)
    .map(kind => READERS[kind](step))
    .filter((reading): reading is Reading => reading !== null)
    .map(reading => ({ label: READING_LABELS[reading.kind], value: `${reading.value} ${reading.unit}` }))
  const speed = targetOf(step, item => item.speed_min_kmh != null && item.speed_max_kmh != null)
  if (speed) rows.push({ label: 'Vitesse', value: `${range(decimal(speed.speed_min_kmh!), decimal(speed.speed_max_kmh!))} km/h` })
  const vma = targetOf(step, item => item.reference === 'vma_percent')
  if (vma) rows.push({ label: 'Part de ta VMA', value: `${range(decimal(vma.minimum), decimal(vma.maximum))} %` })
  if (step.intensity_target) rows.push({ label: 'Intensité', value: step.intensity_target })
  if (step.heart_rate_target) rows.push({ label: 'Zone', value: step.heart_rate_target })
  return rows
}

/** « 1:31–1:35 par répétition » pour les fractions mesurées en mètres. */
export function repetitionTime(step: SessionGuidanceStep): string | null {
  const { repetition_fast_seconds: fast, repetition_slow_seconds: slow } = step
  if (!step.work_distance_meters || fast == null || slow == null) return null
  const text = (seconds: number) => (seconds < 60 ? `${Math.round(seconds)} s` : clock(seconds))
  return range(text(fast), text(slow))
}

export function stepZone(step: SessionGuidanceStep, fallback: Zone): Zone {
  return parseZoneLabel(targetOf(step, item => item.reference === 'heart_rate')?.label) ?? fallback
}
