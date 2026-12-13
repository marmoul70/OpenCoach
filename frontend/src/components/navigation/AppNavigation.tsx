/**
 * Navigation OpenCoach Allure.
 *
 * Quatre onglets : Coach (écran du jour), Plan, Activités, Forme.
 * - Mobile : barre flottante à 5 boutons (4 onglets + « Plus », qui ouvre
 *   le panneau des raccourcis), en-tête avec l'avatar.
 * - PC : menu latéral nuit sur toute la hauteur, rubriques Principal et
 *   Raccourcis ; la zone du titre le replie en colonne d'icônes (choix
 *   gardé sur l'appareil) ; carte du profil en bas.
 * L'avatar porte le compteur des notifications non lues ; il ouvre le
 * panneau du profil : notifications, compte, thème.
 */

import {
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import {
  Activity,
  Backpack,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  CloudSun,
  Flag,
  Gauge,
  HeartPulse,
  LogOut,
  Map as MapIcon,
  MoreHorizontal,
  MessageSquareQuote,
  Monitor,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  Sunrise,
  Trophy,
  UserRound,
  Wallet,
  Utensils,
  type LucideIcon,
} from 'lucide-react'

import {
  SidePanel,
} from '../ui/SidePanel'

import {
  NotificationList,
} from './NotificationList'

import {
  useNotificationFeed,
} from './useNotificationFeed'

import {
  tabForPage,
  type Page,
  type Tab,
} from '../../app/routes'


export type NavigationPage = Page

export type NavigationTheme =
  | 'light'
  | 'dark'
  | 'system'


interface AppNavigationProps {
  activePage: NavigationPage
  firstName: string
  lastName: string
  avatar?: string
  theme: NavigationTheme
  version?: string
  commit?: string
  onNavigate: (
    page: NavigationPage,
  ) => void
  onThemeChange: (
    theme: NavigationTheme,
  ) => void
  onLogout: () => void
  /** Compte administrateur : le lien Administration apparaît sous Réglages. */
  isAdmin?: boolean
}


interface TabItem {
  tab: Tab
  page: NavigationPage
  label: string
  icon: LucideIcon
}


const TABS: TabItem[] = [
  {
    tab: 'today',
    page: 'dashboard',
    label: 'Coach',
    icon: Sunrise,
  },
  {
    tab: 'plan',
    page: 'training',
    label: 'Plan',
    icon: CalendarDays,
  },
  {
    tab: 'activities',
    page: 'activities',
    label: 'Activités',
    icon: Activity,
  },
  {
    tab: 'fitness',
    page: 'health',
    label: 'Forme',
    icon: HeartPulse,
  },
]


interface ShortcutItem {
  page: NavigationPage
  label: string
  icon: LucideIcon
}


const SHORTCUTS: ShortcutItem[] = [
  {
    page: 'coach',
    label: 'Analyse du coach',
    icon: MessageSquareQuote,
  },
  {
    page: 'races',
    label: 'Courses',
    icon: Flag,
  },
  {
    page: 'navigation',
    label: 'Navigation',
    icon: MapIcon,
  },
  {
    page: 'library',
    label: 'Bibliothèque de séances',
    icon: BookOpen,
  },
  {
    page: 'equipment',
    label: 'Matériel',
    icon: Backpack,
  },
  {
    page: 'nutrition',
    label: 'Nutrition',
    icon: Utensils,
  },
  {
    page: 'budget',
    label: 'Budget',
    icon: Wallet,
  },
  {
    page: 'season',
    label: 'Bilan de saison',
    icon: Trophy,
  },
  {
    page: 'weather',
    label: 'Météo',
    icon: CloudSun,
  },
  {
    page: 'feeling',
    label: 'Ressenti',
    icon: Gauge,
  },
  {
    page: 'help',
    label: 'Documentation',
    icon: CircleHelp,
  },
]


const ACCOUNT_LINKS: ShortcutItem[] = [
  {
    page: 'profile-personal',
    label: 'Profil',
    icon: UserRound,
  },
  {
    page: 'profile-sport',
    label: 'Profil sportif',
    icon: HeartPulse,
  },
  {
    page: 'settings',
    label: 'Réglages',
    icon: Settings,
  },
]


// Réservé à l'administrateur de l'instance, juste sous Réglages.
const ADMIN_LINK: ShortcutItem = {
  page: 'admin',
  label: 'Administration',
  icon: ShieldCheck,
}


// Aussi dans les raccourcis ; ici, à côté des réglages qu'elle explique.
const HELP_LINK: ShortcutItem = {
  page: 'help',
  label: 'Documentation',
  icon: CircleHelp,
}


export function AppNavigation({
  activePage,
  firstName,
  lastName,
  avatar,
  theme,
  version,
  commit,
  onNavigate,
  onThemeChange,
  onLogout,
  isAdmin = false,
}: AppNavigationProps) {
  const accountLinks = [...ACCOUNT_LINKS, ...(isAdmin ? [ADMIN_LINK] : []), HELP_LINK]

  const [
    accountOpen,
    setAccountOpen,
  ] = useState(false)

  const [
    shortcutsOpen,
    setShortcutsOpen,
  ] = useState(false)

  const [
    collapsed,
    setCollapsed,
  ] = useState(readCollapsed)

  // Menu replié : le nom de l'élément survolé apparaît à côté de l'icône.
  const [
    tooltip,
    setTooltip,
  ] = useState<{ label: string, top: number } | null>(null)

  function showTooltip(target: HTMLElement, label: string) {
    const rect = target.getBoundingClientRect()
    setTooltip({ label, top: rect.top + rect.height / 2 })
  }

  function hideTooltip() {
    setTooltip(null)
  }

  useEffect(() => {
    document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded'
    try {
      window.localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0')
    } catch {
      // Stockage indisponible : le choix vaut pour la session.
    }
  }, [collapsed])

  const notifications =
    useNotificationFeed()

  const activeTab =
    tabForPage(activePage)

  const onShortcutPage =
    SHORTCUTS.some((item) => item.page === activePage)

  const initials =
    getInitials(firstName, lastName)

  const fullName =
    formatName(firstName, lastName)


  function navigate(
    page: NavigationPage,
  ) {
    setAccountOpen(false)
    setShortcutsOpen(false)
    onNavigate(page)

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'auto',
    })
  }


  return (
    <>
      {/* ================================================
          PC : menu latéral
         ================================================ */}
      <aside
        aria-label="Navigation principale"
        className={[
          'fixed inset-y-0 left-0 z-50 hidden flex-col',
          'border-r border-[var(--oc-nav-border)] bg-[var(--oc-nav-bg)] text-[var(--oc-nav-text)]',
          'transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[5.5rem]' : 'w-[15.5rem]',
        ].join(' ')}
      >
        <Brand
          collapsed={collapsed}
          onClick={() => {
            hideTooltip()
            setCollapsed(value => !value)
          }}
        />

        <div className="oc-sidebar-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3" onScroll={hideTooltip}>
          <SidebarGroup title="Principal" collapsed={collapsed}>
            {TABS.map((item) => (
              <SidebarItem
                key={item.tab}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                active={activeTab === item.tab && !SHORTCUTS.some(shortcut => shortcut.page === activePage)}
                onHover={showTooltip}
                onLeave={hideTooltip}
                onClick={() => navigate(item.page)}
              />
            ))}
          </SidebarGroup>

          <SidebarGroup title="Raccourcis" collapsed={collapsed}>
            {SHORTCUTS.map((item) => (
              <SidebarItem
                key={item.page}
                icon={item.icon}
                label={item.label}
                collapsed={collapsed}
                active={activePage === item.page}
                onHover={showTooltip}
                onLeave={hideTooltip}
                onClick={() => navigate(item.page)}
              />
            ))}
          </SidebarGroup>

        </div>

        <div className="shrink-0 p-3 pt-0">
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label={notifications.unreadCount > 0 ? `Profil de ${fullName}, ${notifications.unreadCount} notification${notifications.unreadCount > 1 ? 's' : ''} non lue${notifications.unreadCount > 1 ? 's' : ''}` : `Profil de ${fullName}`}
            onMouseEnter={event => showTooltip(event.currentTarget, `${fullName} · Profil`)}
            onMouseLeave={hideTooltip}
            className={[
              'flex w-full items-center gap-3 text-left transition',
              collapsed
                ? 'justify-center rounded-full p-1 hover:bg-[var(--oc-nav-hover)]'
                : 'rounded-[14px] bg-[var(--oc-nav-active-bg)] px-3 py-2.5 text-[var(--oc-nav-active-text)] hover:opacity-95',
            ].join(' ')}
          >
            <Avatar avatar={avatar} initials={initials} unread={notifications.unreadCount} />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">
                  {fullName}
                </span>
                <span className="block text-[13px] opacity-70">
                  Profil
                </span>
              </span>
            )}
          </button>
        </div>

        {collapsed && tooltip && (
          <span
            role="tooltip"
            style={{ top: tooltip.top }}
            className="pointer-events-none fixed left-[calc(5.5rem+8px)] z-[60] -translate-y-1/2 whitespace-nowrap rounded-[8px] bg-[var(--oc-nav-bg)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--oc-nav-text)] shadow-[0_8px_24px_rgba(15,23,42,0.25)] ring-1 ring-white/10"
          >
            {tooltip.label}
          </span>
        )}
      </aside>


      {/* ================================================
          Mobile : en-tête
         ================================================ */}
      <header
        className="
          sticky top-0 z-40
          border-b border-[var(--oc-border)]
          bg-[var(--oc-page)]/90
          pt-[env(safe-area-inset-top)]
          backdrop-blur-md
          lg:hidden
        "
      >
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <MobileBrand
            onClick={() => navigate('dashboard')}
          />

          <button
            type="button"
            aria-label={
              notifications.unreadCount > 0
                ? `Profil et notifications, ${notifications.unreadCount} non lue(s)`
                : 'Profil, notifications et réglages'
            }
            onClick={() => setAccountOpen(true)}
            className="rounded-full"
          >
            <Avatar avatar={avatar} initials={initials} size="small" unread={notifications.unreadCount} />
          </button>
        </div>
      </header>


      {/* ================================================
          Mobile : barre d'onglets
         ================================================ */}
      <nav
        aria-label="Onglets"
        className="
          fixed inset-x-0 bottom-0 z-40
          px-2 pb-[max(6px,calc(env(safe-area-inset-bottom)-18px))]
          pointer-events-none
          lg:hidden
        "
      >
        <div
          className="
            pointer-events-auto mx-auto grid h-[66px] max-w-md grid-cols-5 items-center
            rounded-[24px] border border-[var(--oc-border)]
            bg-[var(--oc-surface)]/90 px-0.5
            shadow-[0_10px_30px_rgba(15,23,42,0.10)]
            backdrop-blur-xl backdrop-saturate-150
            dark:shadow-[0_10px_30px_rgba(0,0,0,0.45)]
          "
        >
          {TABS.map((item) => (
            <MobileTab
              key={item.tab}
              icon={item.icon}
              label={item.label}
              active={!shortcutsOpen && !onShortcutPage && activeTab === item.tab}
              onClick={() => navigate(item.page)}
            />
          ))}
          <MobileTab
            icon={MoreHorizontal}
            label="Plus"
            active={shortcutsOpen || onShortcutPage}
            expanded={shortcutsOpen}
            onClick={() => setShortcutsOpen(true)}
          />
        </div>
      </nav>

      {/* ================================================
          Mobile : raccourcis (bouton « Plus »)
         ================================================ */}
      <SidePanel
        open={shortcutsOpen}
        eyebrow="OpenCoach"
        title="Raccourcis"
        onClose={() => setShortcutsOpen(false)}
      >
        <div className="grid grid-cols-2 gap-3">
          {SHORTCUTS.map((item) => (
            <ShortcutTile
              key={item.page}
              item={item}
              active={activePage === item.page}
              onClick={() => navigate(item.page)}
            />
          ))}
        </div>
      </SidePanel>


      {/* ================================================
          Profil, raccourcis, réglages
         ================================================ */}
      <SidePanel
        open={accountOpen}
        eyebrow="OpenCoach"
        title={fullName}
        onClose={() => setAccountOpen(false)}
      >
        <div className="space-y-6">
          <NotificationList
            feed={notifications}
            onViewAll={() => navigate('notifications')}
          />

          <PanelGroup title="Compte">
            {accountLinks.map((item) => (
              <PanelLink
                key={item.page}
                item={item}
                active={activePage === item.page}
                onClick={() => navigate(item.page)}
              />
            ))}
          </PanelGroup>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[var(--oc-muted)]">
              Thème
            </p>

            <div
              role="radiogroup"
              aria-label="Thème"
              className="
                grid grid-cols-3 gap-1
                rounded-full border border-[var(--oc-border)]
                bg-[var(--oc-surface-muted)] p-1
              "
            >
              <ThemeButton
                label="Clair"
                icon={Sun}
                active={theme === 'light'}
                onClick={() => onThemeChange('light')}
              />
              <ThemeButton
                label="Sombre"
                icon={Moon}
                active={theme === 'dark'}
                onClick={() => onThemeChange('dark')}
              />
              <ThemeButton
                label="Auto"
                icon={Monitor}
                active={theme === 'system'}
                onClick={() => onThemeChange('system')}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="
              flex w-full items-center justify-center gap-2
              rounded-full border border-[var(--oc-border)]
              px-4 py-2.5
              text-[15px] font-semibold text-[var(--oc-danger)]
              transition-colors
              hover:bg-[var(--oc-danger-soft)]
            "
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Se déconnecter
          </button>

          <p className="text-center text-[13px] text-[var(--oc-muted-soft)]">
            OpenCoach {version ? `v${version}` : 'dev'}
            {commit ? ` · ${commit.slice(0, 7)}` : ''}
          </p>
        </div>
      </SidePanel>
    </>
  )
}


function Brand({
  collapsed,
  onClick,
}: {
  collapsed: boolean
  onClick: () => void
}) {
  // Toute la zone du titre plie et déplie le menu.
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={!collapsed}
      aria-label={collapsed ? 'Déplier le menu' : 'Replier le menu'}
      title={collapsed ? 'Déplier le menu' : 'Replier le menu'}
      className={[
        'flex h-[76px] w-full shrink-0 items-center gap-2.5 transition-colors hover:bg-[var(--oc-nav-hover)]',
        collapsed ? 'justify-center px-3' : 'px-5',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className="
          flex h-10 w-10 shrink-0 items-center justify-center
          rounded-full bg-[linear-gradient(135deg,var(--oc-accent),#6d5bff)]
          text-[15px] font-extrabold tracking-[-0.04em] text-white
        "
      >
        OC
      </span>
      {!collapsed && (
        <span className="text-[18px] font-bold tracking-[-0.02em] text-[var(--oc-nav-text)]">
          OpenCoach
        </span>
      )}
    </button>
  )
}


function MobileBrand({
  onClick,
}: {
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-[8px]"
    >
      <span
        aria-hidden="true"
        className="
          flex h-8 w-8 items-center justify-center
          rounded-full bg-[linear-gradient(135deg,var(--oc-accent),#6d5bff)]
          text-[13px] font-extrabold tracking-[-0.04em] text-white
        "
      >
        OC
      </span>
      <span className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
        OpenCoach
      </span>
    </button>
  )
}


function SidebarGroup({
  title,
  collapsed,
  children,
}: {
  title: string
  collapsed: boolean
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={title} className="mt-3 first:mt-1">
      {collapsed
        ? <div aria-hidden="true" className="mx-auto my-3 h-px w-8 bg-[var(--oc-nav-divider)]" />
        : <p className="px-3 pb-1.5 pt-2 text-[14px] font-medium text-[var(--oc-nav-text)]">{title}</p>}
      <nav className="flex flex-col gap-0.5">
        {children}
      </nav>
    </div>
  )
}


function SidebarItem({
  icon: Icon,
  label,
  active,
  collapsed,
  onHover,
  onLeave,
  onClick,
}: {
  icon: LucideIcon
  label: string
  active: boolean
  collapsed: boolean
  onHover: (target: HTMLElement, label: string) => void
  onLeave: () => void
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      onMouseEnter={event => onHover(event.currentTarget, label)}
      onMouseLeave={onLeave}
      onFocus={event => onHover(event.currentTarget, label)}
      onBlur={onLeave}
      onClick={onClick}
      className={[
        'flex items-center rounded-[10px] text-[14px] transition-colors',
        collapsed ? 'mx-auto h-10 w-12 justify-center' : 'w-full gap-3 px-3 py-2 text-left',
        active
          ? 'bg-[var(--oc-nav-active-bg)] font-semibold text-[var(--oc-nav-active-text)]'
          : 'font-medium text-[var(--oc-nav-text)]/85 hover:bg-[var(--oc-nav-hover)] hover:text-[var(--oc-nav-text)]',
      ].join(' ')}
    >
      <Icon
        aria-hidden="true"
        className="h-[18px] w-[18px] shrink-0"
        strokeWidth={active ? 2.2 : 1.8}
      />
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  )
}


function MobileTab({
  icon: Icon,
  label,
  active,
  expanded,
  onClick,
}: {
  icon: LucideIcon
  label: string
  active: boolean
  expanded?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-current={active && expanded === undefined ? 'page' : undefined}
      aria-expanded={expanded}
      onClick={onClick}
      className="group flex h-full flex-col items-center justify-center gap-1"
    >
      <span
        className={[
          'flex h-8 w-12 items-center justify-center rounded-full transition-all duration-200',
          active
            ? 'bg-[var(--oc-accent)] text-white'
            : 'text-[var(--oc-muted)] group-active:scale-95 group-active:bg-[var(--oc-surface-hover)]',
        ].join(' ')}
      >
        <Icon
          aria-hidden="true"
          className="h-[20px] w-[20px]"
          strokeWidth={active ? 2.4 : 1.9}
        />
      </span>
      <span
        className={[
          'whitespace-nowrap text-[13px] leading-none tracking-[-0.03em] transition-colors',
          active
            ? 'font-semibold text-[var(--oc-text)]'
            : 'font-medium text-[var(--oc-muted)]',
        ].join(' ')}
      >
        {label}
      </span>
    </button>
  )
}


function ShortcutTile({
  item,
  active,
  onClick,
}: {
  item: ShortcutItem
  active: boolean
  onClick: () => void
}) {
  const Icon = item.icon

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={[
        'flex flex-col items-start gap-3 rounded-[14px] border p-4 text-left transition-colors',
        active
          ? 'border-[var(--oc-accent)]/40 bg-[var(--oc-accent-soft)]'
          : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:bg-[var(--oc-surface-hover)]',
      ].join(' ')}
    >
      <span
        className={[
          'flex h-10 w-10 items-center justify-center rounded-full',
          active
            ? 'bg-[var(--oc-accent)] text-white'
            : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
        ].join(' ')}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="text-[15px] font-semibold text-[var(--oc-text)]">
        {item.label}
      </span>
    </button>
  )
}


function PanelGroup({
  title,
  className = '',
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className}>
      <p className="mb-2 text-[13px] font-medium text-[var(--oc-muted)]">
        {title}
      </p>

      <div
        className="
          divide-y divide-[var(--oc-border)]
          overflow-hidden rounded-[14px]
          border border-[var(--oc-border)]
          bg-[var(--oc-surface)]
        "
      >
        {children}
      </div>
    </div>
  )
}


function PanelLink({
  item,
  active,
  onClick,
}: {
  item: ShortcutItem
  active: boolean
  onClick: () => void
}) {
  const Icon = item.icon

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className="
        flex w-full items-center gap-3
        px-4 py-3 text-left
        transition-colors
        hover:bg-[var(--oc-surface-hover)]
      "
    >
      <Icon
        aria-hidden="true"
        className={[
          'h-[18px] w-[18px]',
          active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]',
        ].join(' ')}
      />

      <span
        className={[
          'flex-1 text-[15px]',
          active
            ? 'font-semibold text-[var(--oc-accent)]'
            : 'font-medium text-[var(--oc-text)]',
        ].join(' ')}
      >
        {item.label}
      </span>

      <ChevronRight
        aria-hidden="true"
        className="h-4 w-4 text-[var(--oc-muted-soft)]"
      />
    </button>
  )
}


function ThemeButton({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string
  icon: LucideIcon
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={[
        'flex items-center justify-center gap-1.5 rounded-full py-2 text-[14px] transition-colors',
        active
          ? 'bg-[var(--oc-surface)] font-semibold text-[var(--oc-text)] ring-1 ring-[var(--oc-border)]'
          : 'font-medium text-[var(--oc-muted)] hover:text-[var(--oc-text)]',
      ].join(' ')}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      {label}
    </button>
  )
}


function Avatar({
  avatar,
  initials,
  size = 'normal',
  unread = 0,
}: {
  avatar?: string
  initials: string
  size?: 'small' | 'normal'
  unread?: number
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <AvatarImage avatar={avatar} initials={initials} size={size} />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="
            absolute -right-2 -top-1.5 flex h-5 min-w-5
            items-center justify-center rounded-full
            border-2 border-[var(--oc-surface)] bg-[var(--oc-danger)]
            px-1 text-[13px] font-bold leading-none tabular-nums text-white
          "
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </span>
  )
}


function AvatarImage({
  avatar,
  initials,
  size,
}: {
  avatar?: string
  initials: string
  size: 'small' | 'normal'
}) {
  const sizeClass =
    size === 'small'
      ? 'h-9 w-9 text-[13px]'
      : 'h-10 w-10 text-[13px]'

  if (avatar) {
    return (
      <img
        src={avatar}
        alt=""
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-[var(--oc-border)]`}
      />
    )
  }

  return (
    <span
      className={[
        sizeClass,
        'flex shrink-0 items-center justify-center rounded-full',
        'bg-[var(--oc-accent-soft)] font-bold text-[var(--oc-accent)]',
      ].join(' ')}
    >
      {initials}
    </span>
  )
}


const COLLAPSED_KEY = 'opencoach.sidebar.collapsed'

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}


function getInitials(
  firstName: string,
  lastName: string,
): string {
  const result = (
    firstName.trim().charAt(0)
    + lastName.trim().charAt(0)
  ).toUpperCase()

  return result || 'OC'
}


function formatName(
  firstName: string,
  lastName: string,
): string {
  const value =
    `${firstName} ${lastName}`.trim()

  return value || 'Athlète OpenCoach'
}
