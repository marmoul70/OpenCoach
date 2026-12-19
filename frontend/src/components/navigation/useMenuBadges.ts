/**
 * Infos affichées dans les menus : prochaine course, produits à vérifier, et
 * badges du jour (séance prévue, nouvelles sorties, vigilance météo).
 */

import type { Page } from '../../app/routes'
import { useBudget } from '../../core/budget/budgetStore'
import { useRaces } from '../../modules/races/raceStore'
import { daysUntil } from '../../modules/races/RacePage/utils'
import { getNextRace } from '../../modules/races/selectors'

import { useLiveBadges } from './useLiveBadges'

export interface MenuBadge {
  text: string
  /** Lu par les lecteurs d'écran et affiché dans la bulle du menu replié. */
  description: string
  /** Orange : demande une action. */
  alert: boolean
}

export type MenuBadges = Partial<Record<Page, MenuBadge>>

export function useMenuBadges(activePage: Page): MenuBadges {
  const { races } = useRaces()
  const { budget } = useBudget()
  const badges: MenuBadges = { ...useLiveBadges(activePage) }

  const race = getNextRace(races)
  if (race) {
    const days = daysUntil(race.date)
    badges.races = {
      text: days === 0 ? 'Jour J' : `J-${days}`,
      description: days === 0 ? 'course aujourd’hui' : `prochaine course dans ${days} jour${days > 1 ? 's' : ''}`,
      alert: false,
    }
  }

  const expiring = budget?.expiring?.length ?? 0
  if (expiring > 0) {
    badges.nutrition = {
      text: String(expiring),
      description: `${expiring} produit${expiring > 1 ? 's' : ''} à vérifier (date de péremption)`,
      alert: true,
    }
  }
  return badges
}
