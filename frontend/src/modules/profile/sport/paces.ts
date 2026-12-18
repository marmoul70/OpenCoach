/**
 * Allures de travail déduites de la VMA, mêmes pourcentages que le moteur
 * (`prescription/physiological.py`) : endurance 67–73 %, seuil 1 75 %,
 * seuil 84,5 %, VMA 100 %.
 */

import type { AthletePhysiology } from '../../../core/profile'

export interface WorkPace {
  label: string
  pace: string
  note: string
}

/** « 5:00 » : allure en min/km pour une vitesse en km/h. */
export function paceFor(speedKmh: number): string {
  const total = Math.round(3600 / speedKmh)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

const percent = (value: number) => `${value.toLocaleString('fr-FR')} %`

export function workPaces(physiology: AthletePhysiology): WorkPace[] {
  const vma = physiology.vma
  if (!vma || vma <= 0) return []
  const bpm = (value?: number) => (value ? ` · ${value} bpm` : '')
  return [
    { label: 'Endurance', pace: `${paceFor(vma * 0.73)}–${paceFor(vma * 0.67)}`, note: '67–73 % VMA' },
    { label: 'Seuil 1', pace: paceFor(vma * 0.75), note: `${percent(75)}${bpm(physiology.thresholdHeartRate1)}` },
    { label: 'Seuil', pace: paceFor(vma * 0.845), note: `${percent(84.5)}${bpm(physiology.thresholdHeartRate2)}` },
    { label: 'VMA', pace: paceFor(vma), note: percent(100) },
  ]
}

export interface ZoneRow {
  key: 'z1' | 'z2' | 'z3' | 'z4' | 'z5'
  label: string
  name: string
  min: number | null
  max: number | null
}

const ZONES: [ZoneRow['key'], string][] = [['z1', 'Récupération'], ['z2', 'Endurance'], ['z3', 'Tempo'], ['z4', 'Seuil'], ['z5', 'Haute intensité']]

/** Zones avec leurs bornes : chacune commence juste au-dessus de la précédente. */
export function zoneRows(physiology: AthletePhysiology): ZoneRow[] {
  let previous: number | null = null
  return ZONES.map(([key, name]) => {
    const max = physiology.heartRateZones[key]?.maxBpm ?? null
    const row: ZoneRow = { key, label: key.toUpperCase(), name, min: previous != null ? previous + 1 : null, max }
    if (max != null) previous = max
    return row
  })
}

export function zoneRange(row: ZoneRow): string {
  if (row.max == null) return '—'
  return row.min == null ? `≤ ${row.max} bpm` : `${row.min}–${row.max} bpm`
}
