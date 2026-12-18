/** Calculs d'affichage du bilan de l'année (sans React). */

import type { Point } from '../../components/charts/paths'
import type { SeasonRecord, SeasonReview } from './seasonApi'

export const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

/** « +24 % », « −8 % » ou « = » ; null sans année d'avant. */
export function evolution(current: number, previous: number | null | undefined): string | null {
  if (!previous) return null
  const change = Math.round((current / previous - 1) * 100)
  if (change === 0) return '='
  return `${change > 0 ? '+' : '−'}${Math.abs(change).toLocaleString('fr-FR')} %`
}

/** Place d'un jour dans l'année, de 0 (1er janvier) à 1 (31 décembre). */
export function yearShare(day: string, year: number): number {
  const start = Date.UTC(year, 0, 1)
  const end = Date.UTC(year + 1, 0, 1)
  return Math.min(1, Math.max(0, (Date.parse(`${day}T12:00:00Z`) - start) / (end - start)))
}

/**
 * Relief de l'année : kilomètres par semaine adoucis par leurs voisines.
 * x et y de 0 à 1, y = 1 pour la plus grosse semaine.
 */
export function reliefPoints(review: Pick<SeasonReview, 'weeks' | 'year'>): Point[] {
  const values = review.weeks.map(week => week.distance_km).filter((value): value is number => value !== null)
  const smooth = values.map((value, index) => {
    const before = values[index - 1] ?? value
    const after = values[index + 1] ?? value
    return (before + 2 * value + after) / 4
  })
  const top = Math.max(...smooth, 1)
  // Les points vont d'un bord à l'autre : la première semaine au 1er janvier, la dernière au 31 décembre.
  const last = Math.max(review.weeks.length - 1, 1)
  return smooth.map((value, index) => [index / last, value / top] as const)
}

/** Hauteur du relief à un endroit de l'année. */
export function heightAt(points: Point[], share: number): number {
  if (points.length === 0) return 0
  const next = points.findIndex(([x]) => x >= share)
  if (next === 0) return points[0][1]
  if (next < 0) return points[points.length - 1][1]
  const [x0, y0] = points[next - 1]
  const [x1, y1] = points[next]
  return y0 + (y1 - y0) * ((share - x0) / (x1 - x0))
}

/** Drapeaux : les courses, sinon les temps forts ; jamais deux au même endroit. */
export function reliefFlags(review: SeasonReview): { share: number; name: string }[] {
  const source = review.races.length > 0 ? review.races : review.records
  const flags: { share: number; name: string }[] = []
  for (const item of source) {
    const share = yearShare(item.day, review.year)
    if (flags.length < 6 && flags.every(flag => Math.abs(flag.share - share) > 0.03)) flags.push({ share, name: item.name })
  }
  return flags
}

/** Force d'une semaine face à une semaine habituelle : 0 (rien) à 4. */
export function weekLevels(weeks: SeasonReview['weeks']): (0 | 1 | 2 | 3 | 4 | null)[] {
  const active = weeks.map(week => week.distance_km ?? 0).filter(value => value > 0).sort((a, b) => a - b)
  const usual = active[Math.floor(active.length / 2)] ?? 1
  return weeks.map(({ distance_km: value }) => {
    if (value === null) return null
    if (value <= 0) return 0
    const ratio = value / usual
    return ratio < 0.6 ? 1 : ratio < 1 ? 2 : ratio < 1.5 ? 3 : 4
  })
}

const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long' })

/** « de janvier à juillet », « en mars ». Une semaine à cheval compte pour l'année affichée. */
export function streakPeriod(start: string | null, end: string | null, year: number): string {
  if (!start || !end) return ''
  const from = start < `${year}-01-01` ? `${year}-01-01` : start
  const first = MONTH.format(new Date(`${from}T12:00:00`))
  const last = MONTH.format(new Date(`${end}T12:00:00`))
  if (first === last) return `en ${first}`
  return `${/^[aeiouéâ]/.test(first) ? 'd’' : 'de '}${first} à ${last}`
}

export function recordPath(record: SeasonRecord): { provider: string; providerActivityId: string } | null {
  return record.provider_activity_id ? { provider: record.provider, providerActivityId: record.provider_activity_id } : null
}
