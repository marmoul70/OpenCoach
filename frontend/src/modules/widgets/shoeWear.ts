import type { Shoe } from '../../core/profile/types'

/** Durée de vie supposée quand la paire n'en a pas (courant pour une chaussure de course). */
export const DEFAULT_SHOE_LIFE_KM = 800

export function shoeWear(shoe: Shoe): { share: number, life: number, worn: boolean } {
  const life = shoe.maxDistanceKm && shoe.maxDistanceKm > 0 ? shoe.maxDistanceKm : DEFAULT_SHOE_LIFE_KM
  const warning = shoe.warningDistanceKm && shoe.warningDistanceKm > 0 ? shoe.warningDistanceKm : life * 0.85
  return { share: shoe.distanceKm / life, life, worn: shoe.distanceKm >= Math.min(warning, life * 0.85) }
}
