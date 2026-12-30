/** Contenu des menus PC et mobile : onglets, pages rangées par groupe, compte. */

import {
  Activity,
  ChartLine,
  Compass,
  SlidersHorizontal,
  Backpack,
  BellRing,
  BookOpen,
  CalendarDays,
  CircleHelp,
  CloudSun,
  Flag,
  Gauge,
  HeartPulse,
  LayoutGrid,
  Map as MapIcon,
  MessageCircle,
  MessageSquareQuote,
  Settings,
  Search,
  Dumbbell,
  ShieldCheck,
  Sunrise,
  Trophy,
  UserRound,
  Utensils,
  Wallet,
  FolderLock,
  TrendingUp,
} from 'lucide-react'

import type { Page, Tab } from '../../app/routes'
import type { DuoShape } from './DuoIcon'

export interface MenuItem {
  page: Page
  label: string
  shape: DuoShape
}

export interface MenuGroup {
  title: string
  /** Icône du groupe dans le menu latéral PC (groupe qui s'ouvre, bulle du menu replié). */
  shape: DuoShape
  items: MenuItem[]
}

const HEART = 'M3.2 13h3.3l1-1.6 2 4 2-6 1.5 3.6h7.8L12 21.3z'

export const TABS: (MenuItem & { tab: Tab })[] = [
  { tab: 'today', page: 'dashboard', label: 'Coach', shape: { icon: Sunrise, fill: 'M6 21v-4a6 6 0 0 1 12 0v4z' } },
  { tab: 'plan', page: 'training', label: 'Plan', shape: { icon: CalendarDays, fill: 'M3 10h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' } },
  { tab: 'activities', page: 'activities', label: 'Activités', shape: { icon: Activity, fill: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z' } },
  { tab: 'fitness', page: 'health', label: 'Forme', shape: { icon: HeartPulse, fill: HEART } },
]

export const MORE_SHAPE: DuoShape = { icon: LayoutGrid, fill: 'M3 3h7v7H3zM14 14h7v7h-7z' }

// Dans le panneau du profil.
export const HELP_LINK: MenuItem = {
  page: 'help', label: 'Documentation', shape: { icon: CircleHelp, fill: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z' },
}

// En bas du menu sur PC, au-dessus de Rechercher : ouvre la discussion CoachIA (serveur installé avec --ia).
export const COACH_IA_ITEM: Pick<MenuItem, 'label' | 'shape'> = {
  label: 'CoachIA', shape: { icon: MessageCircle, fill: 'M12 3a9 9 0 0 0-7.8 13.5L3 21l4.5-1.2A9 9 0 1 0 12 3z' },
}

// En bas du menu sur PC : ouvre la recherche (Ctrl+K), pas une page.
export const SEARCH_ITEM: Pick<MenuItem, 'label' | 'shape'> = {
  label: 'Rechercher', shape: { icon: Search, fill: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z' },
}

export const GROUPS: MenuGroup[] = [
  {
    title: 'Préparer',
    shape: { icon: Compass, fill: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z' },
    items: [
      { page: 'races', label: 'Courses', shape: { icon: Flag, fill: 'M4 4.5C5 3.6 6.3 3 8 3c3 0 5 2 8 2 1.6 0 2.9-.4 4-1v10c-1 .7-2.3 1-4 1-3 0-5-2-8-2-1.7 0-3 .6-4 1.5z' } },
      { page: 'strength', label: 'Renfo', shape: { icon: Dumbbell, fill: 'M7 8h10v8H7z' } },
      { page: 'navigation', label: 'Navigation', shape: { icon: MapIcon, fill: 'M9 3.5 15 6v14.5L9 18z' } },
      { page: 'library', label: 'Bibliothèque', shape: { icon: BookOpen, fill: 'M12 7a4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3z' } },
      { page: 'weather', label: 'Météo', shape: { icon: CloudSun, fill: 'M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z' } },
    ],
  },
  {
    title: 'Suivre',
    shape: { icon: ChartLine, fill: 'M3 21V12l5-4 5 5 8-8v16z' },
    items: [
      { page: 'coach', label: 'Analyse du coach', shape: { icon: MessageSquareQuote, fill: 'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7l-5 5V5a2 2 0 0 1 2-2z' } },
      { page: 'feeling', label: 'Ressenti', shape: { icon: Gauge, fill: 'M3.3 19a10 10 0 1 1 17.4 0z' } },
      { page: 'level', label: 'Progression', shape: { icon: TrendingUp, fill: 'M3 20h18V8l-7 7-4-4-7 7z' } },
      { page: 'season', label: 'Bilan de l’année', shape: { icon: Trophy, fill: 'M6 3h12v6a6 6 0 0 1-12 0z' } },
    ],
  },
  {
    title: 'Gérer',
    shape: { icon: SlidersHorizontal, fill: 'M3 4h18v16H3z' },
    items: [
      { page: 'equipment', label: 'Matériel', shape: { icon: Backpack, fill: 'M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z' } },
      { page: 'nutrition', label: 'Nutrition', shape: { icon: Utensils, fill: 'M16 15V4c2.5 0 5 3 5 6.5V15zM3 2h8v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z' } },
      { page: 'budget', label: 'Budget', shape: { icon: Wallet, fill: 'M3 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2z' } },
      { page: 'reminders', label: 'Rappels', shape: { icon: BellRing, fill: 'M6 9a6 6 0 0 1 12 0v4l2 4H4l2-4z' } },
    ],
  },
]

export const ACCOUNT_LINKS: MenuItem[] = [
  { page: 'profile-personal', label: 'Profil', shape: { icon: UserRound, fill: 'M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z' } },
  { page: 'profile-sport', label: 'Profil sportif', shape: { icon: HeartPulse, fill: HEART } },
  { page: 'documents', label: 'Mes documents', shape: { icon: FolderLock, fill: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' } },
  { page: 'settings', label: 'Réglages', shape: { icon: Settings, fill: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z' } },
]

// Réservé à l'administrateur de l'instance, juste sous Réglages.
export const ADMIN_LINK: MenuItem = {
  page: 'admin', label: 'Administration', shape: { icon: ShieldCheck, fill: 'M4 6c3 0 6-1.5 8-3.5V22c-4.5-1.5-8-4-8-9z' },
}

/** Vrai pour une page rangée dans un groupe, donc sous « Plus » sur mobile. */
export function isMenuPage(page: Page): boolean {
  return page === HELP_LINK.page || GROUPS.some(group => group.items.some(item => item.page === page))
}


/**
 * Largeur des tuiles du volet « Plus » sur une grille de 6 : trois par ligne (2 colonnes chacune),
 * ou deux par ligne (3 colonnes) pour que chaque ligne soit pleine. Les tuiles larges vont en haut
 * du premier groupe, en bas des autres.
 */
export function sheetSpans(count: number, wideFirst: boolean): (2 | 3 | 6)[] {
  if (count === 1) return [6]
  const rest = count % 3
  const wide = rest === 2 ? 2 : rest === 1 ? 4 : 0
  const spans: (2 | 3)[] = Array.from({ length: count }, () => 2)
  for (let index = 0; index < wide; index += 1) spans[wideFirst ? index : count - 1 - index] = 3
  return spans
}
