/** Image d'une sortie à partager : règles pures (tracé, profil, chiffres courts). */

import type { ActivityChartPoint } from '../../../core/activities/api'
import type { TrackPoint } from '../../navigation/routeApi'
import type { ProfilePoint } from '../../navigation/routeGeometry'
import type { HeroFigure } from './heroFigures'

const MAX_POINTS = 1500

function thin<T>(items: T[]): T[] {
  if (items.length <= MAX_POINTS) return items
  const step = items.length / MAX_POINTS
  return Array.from({ length: MAX_POINTS }, (_, index) => items[Math.floor(index * step)]).concat(items[items.length - 1])
}

export function shareTrack(chart: ActivityChartPoint[]): TrackPoint[] {
  return thin(chart.filter(point => point.latitude != null && point.longitude != null))
    .map(point => [point.latitude as number, point.longitude as number, point.altitude_m ?? null])
}

export function shareProfile(chart: ActivityChartPoint[]): ProfilePoint[] {
  return thin(chart.filter(point => point.distance_m != null && point.altitude_m != null))
    .map(point => ({ km: (point.distance_m as number) / 1000, elevation: point.altitude_m as number, position: [point.latitude ?? 0, point.longitude ?? 0] }))
}

/** « 1 h 05 min » → « 1 h 05 », « 25 min 36 s » → « 25:36 » : quatre chiffres tiennent sur une ligne. */
export function shortDuration(value: string): string {
  const hours = /^(\d+) h (\d{2}) min$/.exec(value)
  if (hours) return `${hours[1]} h ${hours[2]}`
  const minutes = /^(\d+) min (\d{2}) s$/.exec(value)
  return minutes ? `${minutes[1]}:${minutes[2]}` : value
}

export function shareStats(main: HeroFigure[]): HeroFigure[] {
  return main.slice(0, 4).map(figure => (figure.label === 'Durée' ? { ...figure, value: shortDuration(figure.value) } : figure))
}

/** « + 520 m · − 515 m » : l'encadré du bas de l'image, s'il y a du relief. */
export function reliefLine(metrics: { label: string, value: string }[]): { label: string, line: string } | undefined {
  const gain = metrics.find(metric => metric.label === 'Dénivelé +')?.value
  const loss = metrics.find(metric => metric.label === 'Dénivelé −')?.value
  if (!gain || gain === '—' || gain === '0 m') return undefined
  return { label: 'Dénivelé', line: loss && loss !== '—' ? `+ ${gain} · − ${loss}` : `+ ${gain}` }
}
