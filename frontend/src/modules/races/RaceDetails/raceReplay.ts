/** Course rejouée : avance ou retard cumulé sur le plan, kilomètre par kilomètre (règles pures). */

import type { RaceDebriefSection } from '../raceDebriefApi'

export interface GapPoint {
  km: number
  /** Minutes de retard cumulées (négatif = avance). */
  delta: number
}

/** Point de départ à 0, puis l'écart cumulé à la fin de chaque tronçon. */
export function gapCurve(sections: RaceDebriefSection[]): GapPoint[] {
  if (!sections.length) return []
  const points: GapPoint[] = [{ km: sections[0].start_km, delta: 0 }]
  let total = 0
  for (const section of sections) {
    total += section.delta_minutes
    points.push({ km: section.end_km, delta: Math.round(total * 10) / 10 })
  }
  return points
}

/** « 6 min de retard », « 2 min d'avance », « Pile dans le plan ». */
export function gapText(delta: number): string {
  const minutes = Math.round(Math.abs(delta))
  if (minutes < 1) return 'Pile dans le plan'
  const amount = minutes >= 60 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`
  return delta > 0 ? `${amount} de retard` : `${amount} d’avance`
}

/** Plus gros écart dans un sens et dans l'autre, pour l'échelle (au moins ±2 min). */
export function gapDomain(points: GapPoint[]): { low: number, high: number } {
  const values = points.map(point => point.delta)
  return { low: Math.min(-2, ...values), high: Math.max(2, ...values) }
}

export const TERRAIN_LABELS: Record<string, string> = {
  climb: 'Montées',
  descent: 'Descentes',
  flat: 'Roulant',
}
