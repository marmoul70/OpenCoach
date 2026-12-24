/**
 * Familles de sports : une icône et une couleur par famille, quel que soit
 * le libellé du fournisseur (« Run », « Course extérieure », « TrailRun »…).
 */

import {
  Bike,
  Dumbbell,
  Footprints,
  Mountain,
  PersonStanding,
  Waves,
  type LucideIcon,
} from 'lucide-react'


export type SportFamily =
  | 'run'
  | 'trail'
  | 'bike'
  | 'swim'
  | 'strength'
  | 'walk'
  | 'other'


// Le renforcement passe avant le vélo : « hybride » contient « ride ».
const FAMILY_PATTERNS: Array<[SportFamily, RegExp]> = [
  ['trail', /trail/i],
  ['run', /run|course/i],
  ['strength', /weight|renforcement|strength|hybrid|hybride|workout|cardio|yoga|musculation|hiit/i],
  ['bike', /ride|bike|vélo|velo|cycl|vtt|gravel/i],
  ['swim', /swim|natation|nage|eau calme|paddle|kayak/i],
  ['walk', /walk|marche|hike|rando/i],
]


export function sportFamily(
  sportType: string,
): SportFamily {
  return (
    FAMILY_PATTERNS.find(([, pattern]) => pattern.test(sportType))?.[0]
    ?? 'other'
  )
}


export const SPORT_ICONS: Record<SportFamily, LucideIcon> = {
  run: Footprints,
  trail: Mountain,
  bike: Bike,
  swim: Waves,
  strength: Dumbbell,
  walk: PersonStanding,
  other: Footprints,
}


/** Couleur de la famille (pastille et vignette). */
export const SPORT_COLORS: Record<SportFamily, string> = {
  run: 'var(--oc-accent)',
  trail: 'var(--oc-zone-3)',
  bike: 'var(--oc-zone-2)',
  swim: 'var(--oc-neutral-mark)',
  strength: 'var(--oc-neutral-mark)',
  walk: 'var(--oc-muted)',
  other: 'var(--oc-muted)',
}


/** Sports où l'allure au kilomètre a du sens. */
export function showsPace(
  family: SportFamily,
): boolean {
  return family === 'run' || family === 'trail' || family === 'walk'
}
