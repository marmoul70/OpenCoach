/** Aides de la carte « Niveau de course à pied ». */

import type { CorosPaceZone } from '../../core/integrations/coros'

function pace(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}'${String(seconds % 60).padStart(2, '0')}"`
}

export function formatPaceRange(zone: Pick<CorosPaceZone, 'fastest_seconds_per_km' | 'slowest_seconds_per_km'>): string {
  if (zone.fastest_seconds_per_km == null) return `< ${pace(zone.slowest_seconds_per_km)}/km`
  return `${pace(zone.fastest_seconds_per_km)} - ${pace(zone.slowest_seconds_per_km)}/km`
}

export function formatZoneTime(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

/** Arc SVG de ``from`` à ``to`` degrés (0° = à droite, sens horaire). */
export function gaugeArc(cx: number, cy: number, radius: number, from: number, to: number): string {
  const point = (angle: number) => {
    const rad = (angle * Math.PI) / 180
    return `${(cx + Math.cos(rad) * radius).toFixed(2)} ${(cy + Math.sin(rad) * radius).toFixed(2)}`
  }
  const large = to - from > 180 ? 1 : 0
  return `M ${point(from)} A ${radius} ${radius} 0 ${large} 1 ${point(to)}`
}
