/** Plan de ravitaillement de la prochaine course : frise, quantités, besoins par produit. Règles pures. */

import type { ProductKind } from '../../core/nutrition/productsApi'
import type { RaceFuel, RaceIntake } from '../races/racePlanApi'
import { portions } from './stock/product'

/** Objectifs pris par le coach quand le profil n'en donne pas (`planning/race_nutrition.py`). */
export const DEFAULT_GOALS = { carbs: 70, fluids: 600, sodium: 500 } as const

export interface Lane {
  key: 'gels' | 'slow'
  marks: (RaceIntake & { left: number })[]
}

/** Deux lignes : les gels (et gommes) en haut, compotes et barres dessous, pour ne pas se chevaucher. */
export function lanes(fuel: RaceFuel): Lane[] {
  const minutes = fuel.minutes ?? 0
  if (!minutes || !fuel.schedule?.length) return []
  const place = (intake: RaceIntake) => ({ ...intake, left: Math.min(100, (intake.minute / minutes) * 100) })
  const slow = new Set(['compote', 'bar'])
  return ([
    { key: 'gels', marks: fuel.schedule.filter(intake => !slow.has(intake.kind)).map(place) },
    { key: 'slow', marks: fuel.schedule.filter(intake => slow.has(intake.kind)).map(place) },
  ] as Lane[]).filter(lane => lane.marks.length > 0)
}

/** Repères d'heures sous la frise : toutes les heures, ou plus espacés pour une longue course. */
export function hourTicks(minutes: number): { label: string, left: number }[] {
  if (minutes <= 0) return []
  const hours = Math.floor(minutes / 60)
  const step = Math.max(1, Math.ceil(hours / 7))
  const ticks: { label: string, left: number }[] = []
  for (let hour = step; hour <= hours; hour += step) ticks.push({ label: `${hour} h`, left: (hour * 60 / minutes) * 100 })
  return ticks
}

export function clockOf(minute: number): string {
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`
}

/** « 7 gels » dont le gel de secours, compté sur la première ligne de son type. */
export interface Packing {
  key: string
  kind: string
  name: string
  count: number
  label: string
  spare: boolean
}

export function packing(fuel: RaceFuel): Packing[] {
  let spareGiven = false
  return fuel.quantities.map((item, index) => {
    const spare = !spareGiven && item.kind === fuel.spare_kind
    if (spare) spareGiven = true
    const count = item.count + (spare ? 1 : 0)
    return { key: `${item.name}-${index}`, kind: item.kind, name: item.name, count, label: portions(item.kind as ProductKind, count), spare }
  })
}

/** Portions à prévoir pour la course, par produit (gel de secours compris). */
export function needsByProduct(fuel: RaceFuel | null): Map<string, number> {
  const needs = new Map<string, number>()
  if (!fuel) return needs
  const ids = new Map(fuel.quantities.map(item => [item.name, item.product_id]))
  for (const item of packing(fuel)) {
    const id = ids.get(item.name)
    if (id) needs.set(id, (needs.get(id) ?? 0) + item.count)
  }
  return needs
}

/** Texte du besoin face au stock : rien si le stock n'est pas compté. */
export function needNote(stock: number | null | undefined, need: number | undefined): { text: string, short: boolean } | null {
  if (need === undefined || stock == null) return null
  if (stock >= need) return { text: `Assez pour la course (${need})`, short: false }
  return { text: `Il en manque ${Math.ceil(need - stock)} pour la course`, short: true }
}
