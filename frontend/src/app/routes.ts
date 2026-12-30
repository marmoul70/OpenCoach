/**
 * Adresses des écrans OpenCoach.
 *
 * Chaque écran a sa propre adresse : le geste retour du téléphone et
 * le bouton précédent du navigateur ramènent à l'écran d'avant.
 */

import {
  isActivitiesPath,
} from '../modules/activities/activityRoute'
import { isNavigationPath } from '../modules/navigation/navigationRoute'
import { isRacesPath } from '../modules/races/raceRoute'
import { isTrainingPath } from '../modules/training/sessionRoute'


export type Page =
  | 'dashboard'
  | 'coach'
  | 'training'
  | 'feeling'
  | 'profile-personal'
  | 'profile-sport'
  | 'documents'
  | 'settings'
  | 'races'
  | 'activities'
  | 'weather'
  | 'health'
  | 'notifications'
  | 'library'
  | 'strength'
  | 'season'
  | 'level'
  | 'equipment'
  | 'nutrition'
  | 'budget'
  | 'reminders'
  | 'navigation'
  | 'admin'
  | 'help'


/** Les quatre onglets principaux de la navigation. */
export type Tab =
  | 'today'
  | 'plan'
  | 'activities'
  | 'fitness'


const PAGE_PATHS: Record<Page, string> = {
  dashboard: '/',
  coach: '/coach',
  training: '/training',
  feeling: '/feeling',
  'profile-personal': '/profile',
  'profile-sport': '/profile/sport',
  documents: '/profile/documents',
  settings: '/settings',
  races: '/races',
  activities: '/activities',
  weather: '/weather',
  health: '/health',
  notifications: '/notifications',
  library: '/library',
  strength: '/strength',
  season: '/season',
  level: '/progression',
  equipment: '/equipment',
  nutrition: '/nutrition',
  budget: '/budget',
  reminders: '/reminders',
  navigation: '/navigation',
  admin: '/admin',
  help: '/help',
}


export function pathForPage(
  page: Page,
): string {
  return PAGE_PATHS[page]
}


export function pageFromLocation(
  location: Pick<Location, 'pathname' | 'search'>,
): Page {
  const pathname =
    location.pathname.replace(/\/+$/, '')
    || '/'

  // Ancienne adresse de Progression (1.150.0), gardée pour les liens déjà ouverts.
  if (pathname === '/level') return 'level'

  // Page d'une sortie : /activities/<fournisseur>/<identifiant>.
  if (isActivitiesPath(pathname)) {
    return 'activities'
  }

  // Page d'une course : /races/<identifiant>.
  if (isRacesPath(pathname)) {
    return 'races'
  }

  // Éditeur d'un parcours : /navigation/<identifiant>.
  if (isNavigationPath(pathname)) {
    return 'navigation'
  }

  // Plan ou page d'une séance (/training/<identifiant>) ; les anciennes
  // notifications visent encore la séance par ?session=.
  if (
    isTrainingPath(pathname)
    // La Bibliothèque ouvre une de ses séances par ?session=<nom> : pas un ancien lien.
    || (pathname !== PAGE_PATHS.library && new URLSearchParams(location.search).has('session'))
  ) {
    return 'training'
  }

  const match = (
    Object.entries(PAGE_PATHS) as [Page, string][]
  ).find(
    ([, path]) => path === pathname,
  )

  return match?.[0] ?? 'dashboard'
}


/** Onglet mis en évidence pour un écran donné. */
export function tabForPage(
  page: Page,
): Tab | null {
  switch (page) {
    case 'dashboard':
    case 'coach':
    case 'weather':
      return 'today'

    case 'training':
    case 'races':
    case 'library':
    case 'strength':
      return 'plan'

    case 'activities':
      return 'activities'

    case 'health':
    case 'feeling':
    case 'season':
    case 'level':
      return 'fitness'

    default:
      return null
  }
}
