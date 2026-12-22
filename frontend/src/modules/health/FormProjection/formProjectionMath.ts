/** Calculs d'affichage de la forme prévue (règles pures). */

import type { FormPoint } from './formProjectionApi'

const DAY = 86_400_000

export function dayIndex(points: readonly FormPoint[], day: string): number {
  if (points.length === 0) return -1
  const first = Date.parse(`${points[0].day}T00:00:00Z`)
  return Math.round((Date.parse(`${day}T00:00:00Z`) - first) / DAY)
}

/** Bornes verticales communes aux deux courbes, avec un peu de marge. */
export function valueRange(points: readonly FormPoint[]): [number, number] {
  const values = points.flatMap(point => [point.ctl, point.atl])
  if (values.length === 0) return [0, 1]
  const low = Math.min(...values)
  const high = Math.max(...values)
  const margin = Math.max(4, (high - low) * 0.1)
  return [Math.max(0, low - margin), high + margin]
}

/** Fraîcheur écrite avec son signe : « +12 », « −8 ». */
export function signed(value: number): string {
  const rounded = Math.round(value)
  if (rounded > 0) return `+${rounded}`
  if (rounded < 0) return `−${Math.abs(rounded)}`
  return '0'
}

export function shortDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** Repères de mois sous l'axe : le 1er de chaque mois, assez espacés. */
export function monthTicks(points: readonly FormPoint[]): Array<{ index: number, label: string }> {
  const ticks: Array<{ index: number, label: string }> = []
  points.forEach((point, index) => {
    if (index === 0 || point.day.slice(8) !== '01') return
    const label = new Date(`${point.day}T12:00:00`).toLocaleDateString('fr-FR', { month: 'short' })
    if (ticks.length === 0 || index - ticks[ticks.length - 1].index > 20) ticks.push({ index, label })
  })
  return ticks
}

/** Moyenne glissante centrée, pour une courbe lisible (l'infobulle garde la valeur du jour). */
export function smoothed(values: readonly number[], radius = 2): number[] {
  return values.map((_, index) => {
    const from = Math.max(0, index - radius)
    const to = Math.min(values.length - 1, index + radius)
    let sum = 0
    for (let position = from; position <= to; position++) sum += values[position]
    return sum / (to - from + 1)
  })
}
