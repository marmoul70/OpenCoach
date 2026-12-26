/** Icône et teinte de chaque catégorie de dépense (teintes de cobalt, de la plus franche à la plus pâle). */

import { Backpack, Bike, Droplet, Dumbbell, Flag, Footprints, Package, Shirt, Watch } from 'lucide-react'

export const CATEGORY_ICONS: Record<string, typeof Flag> = {
  shoes: Footprints, bikes: Bike, watches: Watch, clothing: Shirt, accessories: Backpack, strength: Dumbbell, races: Flag, nutrition: Droplet, other: Package,
}

const SHADES = [100, 72, 52, 38, 27, 19, 13, 9]

/** Teinte de la n-ième part : le cobalt mêlé au fond de la carte, suit le thème clair ou sombre. */
export function shade(index: number): string {
  const percent = SHADES[Math.min(index, SHADES.length - 1)]
  return `color-mix(in srgb, var(--oc-accent) ${percent}%, var(--oc-surface))`
}
