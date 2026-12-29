/**
 * Repères d'un parcours (points nommés du GPX). COROS les garde comme points de
 * passage : la montre prévient à l'approche. Règles pures.
 */

import type { Position, RouteWaypoint, TrackPoint } from '../routeApi'

/** Noms proposés, courts pour tenir sur l'écran de la montre. */
export const WAYPOINT_SUGGESTIONS = ['Début côte', 'Haut côte', 'Début descente', 'Ravito', 'Attention', 'Demi-tour']

/** Longueur gardée : l'écran de la montre coupe les noms trop longs. */
export const WAYPOINT_NAME_MAX = 30

/** Au-delà, le repère reste où il a été touché plutôt que sur le tracé. */
const SNAP_METERS = 60

function meters(a: Position, b: Position): number {
  const rad = Math.PI / 180
  const x = (b[1] - a[1]) * rad * Math.cos(((a[0] + b[0]) / 2) * rad)
  const y = (b[0] - a[0]) * rad
  return Math.hypot(x, y) * 6_371_000
}

/** Le repère est posé sur le tracé le plus proche (la montre le compare à la trace suivie). */
export function snapToTrack(position: Position, track: TrackPoint[]): Position {
  let best: Position | null = null
  let distance = Infinity
  for (const point of track) {
    const candidate: Position = [point[0], point[1]]
    const gap = meters(position, candidate)
    if (gap < distance) {
      distance = gap
      best = candidate
    }
  }
  return best && distance <= SNAP_METERS ? [round(best[0]), round(best[1])] : [round(position[0]), round(position[1])]
}

const round = (value: number) => Math.round(value * 1e6) / 1e6

/** Premier nom proposé pas encore utilisé, sinon « Repère n ». */
export function nextWaypointName(waypoints: RouteWaypoint[]): string {
  const used = new Set(waypoints.map(waypoint => waypoint.name))
  if (!used.has('Début côte')) return 'Début côte'
  if (!used.has('Haut côte')) return 'Haut côte'
  let index = waypoints.length + 1
  while (used.has(`Repère ${index}`)) index += 1
  return `Repère ${index}`
}

export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, WAYPOINT_NAME_MAX)
}
