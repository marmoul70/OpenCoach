/** Icône d'un type de produit de course. */

import { Apple, Candy, Cookie, Droplet, GlassWater, Package } from 'lucide-react'

export const KIND_ICONS: Record<string, typeof Droplet> = {
  gel: Droplet, chew: Candy, other: Package, compote: Apple, bar: Cookie, drink: GlassWater,
}
