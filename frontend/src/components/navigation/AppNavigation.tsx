/**
 * Navigation OpenCoach Allure.
 *
 * Quatre onglets : Coach (écran du jour), Plan, Activités, Forme ; les
 * autres pages sont rangées en trois groupes (`menu.ts`) : Préparer,
 * Suivre, Gérer.
 * - Mobile : barre flottante à 5 boutons (4 onglets + « Plus », qui ouvre
 *   le volet « Toutes les pages » au-dessus de la barre), en-tête avec l'avatar.
 * - PC : menu latéral nuit sur toute la hauteur ; la zone du titre le
 *   replie en colonne d'icônes (choix gardé sur l'appareil) ;
 *   documentation et carte du profil en bas.
 * Pastilles (`useMenuBadges.ts`) : jours avant la prochaine course,
 * produits dont la date de péremption est à vérifier, séance du jour (Plan),
 * nouvelles sorties (Activités) et vigilance météo. Sur téléphone, une
 * pastille orange sur « Plus » signale une alerte rangée dans le volet.
 * L'avatar porte le compteur des notifications non lues ; il ouvre le
 * panneau du profil : notifications, compte, thème.
 */

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import {
  ChevronRight,
  LogOut,
  MessageSquareWarning,
  Monitor,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react'

import {
  Logo,
} from '../brand/Logo'

import {
  SidePanel,
} from '../ui/SidePanel'

import {
  DuoIcon,
  type DuoShape,
} from './DuoIcon'

import {
  ACCOUNT_LINKS,
  ADMIN_LINK,
  GROUPS,
  HELP_LINK,
  SEARCH_ITEM,
  COACH_IA_ITEM,
  isMenuPage,
  MORE_SHAPE,
  TABS,
  type MenuGroup,
  type MenuItem,
  sheetSpans,
} from './menu'

import {
  NotificationList,
} from './NotificationList'

import {
  useMenuBadges,
  type MenuBadge,
  type MenuBadges,
} from './useMenuBadges'

import {
  useNotificationFeed,
} from './useNotificationFeed'

import {
  tabForPage,
  type Page,
} from '../../app/routes'

import { CoachIaHeaderButton } from '../../modules/coachIa/CoachIaLauncher'
import { adminTotal, avatarCount, useAdminCounts } from '../../core/admin/useAdminCounts'
import { openCoachIa } from '../../modules/coachIa/openCoachIa'
import { useCoachIaStatus } from '../../modules/coachIa/useCoachIaStatus'
import { SearchHeaderButton } from '../../modules/search/SearchHeaderButton'
import { openSearch } from '../../modules/search/searchApi'
import { InstallCard } from '../../modules/pwa/InstallCard'
import { openFeedback } from '../../modules/feedback/feedbackApi'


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

  const coachIa = useCoachIaStatus()
  const notifications =
    useNotificationFeed()
  const adminCounts = useAdminCounts(isAdmin)
  const adminPending = adminTotal(adminCounts)
  const bubble = avatarCount(notifications.unreadCount, adminCounts)

  const activeTab =
    tabForPage(activePage)

  const onMenuPage =
    isMenuPage(activePage)

  const badges =
    useMenuBadges(activePage)

  // Menu latéral PC : un seul groupe ouvert à la fois. Déplié, celui de la page en cours
  // s'ouvre tout seul ; replié, la bulle ne s'ouvre qu'au clic.
  const [
    openGroup,
    setOpenGroup,
  ] = useState<string | null>(() => (collapsed ? null : groupOfPage(activePage)))
  const [
    groupKey,
    setGroupKey,
  ] = useState(`${activePage}|${collapsed}`)
  if (groupKey !== `${activePage}|${collapsed}`) {
    // Nouvelle page ou menu replié/déplié : on suit la page en cours (rien d'ouvert en replié).
    setGroupKey(`${activePage}|${collapsed}`)
    setOpenGroup(collapsed ? null : (groupOfPage(activePage) ?? openGroup))
  }

  // Alerte rangée dans le volet « Plus » (téléphone) : signalée sur l'onglet.
  const hiddenAlert =
    GROUPS.some(group => group.items.some(item => badges[item.page]?.alert))

  const initials =
    getInitials(firstName, lastName)

  const fullName =
    formatName(firstName, lastName)


  function navigate(
    page: NavigationPage,
  ) {
    setAccountOpen(false)
    setShortcutsOpen(false)
    // Retoucher l'onglet de la page ouverte : retour en haut, en douceur.
    const again = page === activePage
    onNavigate(page)

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: again ? 'smooth' : 'auto',
    })
  }


  return (
    <>
      {/* Premier élément du clavier : saute le menu (invisible tant qu'il n'a pas le focus). */}
      <a
        href="#contenu"
        onClick={(event) => {
          // Pas de « #contenu » dans l'adresse : les sous-pages suivent l'adresse.
          event.preventDefault()
          document.getElementById('contenu')?.focus()
        }}
        className="sr-only z-[130] rounded-full bg-[var(--oc-accent-solid)] text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(15,23,42,0.25)] focus:not-sr-only focus:fixed focus:px-4 focus:py-2.5 focus:left-3 focus:top-[calc(env(safe-area-inset-top)+8px)]"
      >
        Aller au contenu
      </a>

      {/* ================================================
          PC : menu latéral
         ================================================ */}
      <nav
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
          <SidebarGroup title="Principal" collapsed={collapsed} first>
            {TABS.map((item) => (
              <SidebarItem
                key={item.tab}
                item={item}
                badge={badges[item.page]}
                collapsed={collapsed}
                active={activeTab === item.tab && !onMenuPage}
                onHover={showTooltip}
                onLeave={hideTooltip}
                onClick={() => navigate(item.page)}
              />
            ))}
          </SidebarGroup>

          <div aria-hidden="true" className={`my-3 h-px bg-[var(--oc-nav-divider)] ${collapsed ? 'mx-auto w-7' : 'mx-3'}`} />

          {/* Groupes : un seul ouvert à la fois, au clic (déplié) ; bulle à côté de l'icône (replié). */}
          <div className="flex flex-col gap-0.5">
            {GROUPS.map((group) => (
              <SidebarFolder
                key={group.title}
                group={group}
                badges={badges}
                activePage={activePage}
                collapsed={collapsed}
                open={openGroup === group.title}
                onToggle={() => {
                  hideTooltip()
                  setOpenGroup(value => (value === group.title ? null : group.title))
                }}
                onClose={() => setOpenGroup(null)}
                onHover={showTooltip}
                onLeave={hideTooltip}
                onNavigate={(page) => {
                  if (collapsed) setOpenGroup(null)
                  navigate(page)
                }}
              />
            ))}
          </div>
        </div>

        <div className="mx-3 flex shrink-0 flex-col gap-1 border-t border-[var(--oc-nav-divider)] pb-3 pt-2">
          {coachIa?.installed && (
            <SidebarItem
              item={COACH_IA_ITEM}
              collapsed={collapsed}
              active={false}
              onHover={showTooltip}
              onLeave={hideTooltip}
              onClick={() => openCoachIa()}
            />
          )}
          <SidebarItem
            item={SEARCH_ITEM}
            collapsed={collapsed}
            active={false}
            onHover={showTooltip}
            onLeave={hideTooltip}
            onClick={openSearch}
          />
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-label={profileLabel(`Profil de ${fullName}`, notifications.unreadCount, adminPending)}
            onMouseEnter={event => showTooltip(event.currentTarget, `${fullName} · Profil`)}
            onMouseLeave={hideTooltip}
            className={[
              'flex items-center gap-3 text-left transition-colors',
              collapsed
                ? 'mx-auto justify-center rounded-full p-1 hover:bg-[var(--oc-nav-hover)]'
                : 'w-full rounded-[14px] bg-[var(--oc-nav-hover)] px-3 py-2.5 text-[var(--oc-nav-text)] hover:bg-[var(--oc-nav-divider)]',
            ].join(' ')}
          >
            <Avatar avatar={avatar} initials={initials} unread={bubble} ring="nav" />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">
                  {fullName}
                </span>
                <span className="block text-[13px] text-[var(--oc-nav-muted)]">
                  Profil et réglages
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
      </nav>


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

          <div className="flex items-center gap-2">
          <SearchHeaderButton />
          <CoachIaHeaderButton />
          <button
            type="button"
            aria-label={profileLabel(`Profil de ${fullName}`, notifications.unreadCount, adminPending)}
            onClick={() => setAccountOpen(true)}
            className="flex size-10 shrink-0 items-center justify-center rounded-full"
          >
            {/* Même taille (40 px) et même centrage que la loupe et CoachIA : sinon l'avatar remonte. */}
            <Avatar avatar={avatar} initials={initials} unread={bubble} ring="page" />
          </button>
          </div>
        </div>
      </header>


      {/* ================================================
          Mobile : barre d'onglets
         ================================================ */}
      <nav
        aria-label="Onglets"
        className={[
          'pointer-events-none fixed inset-x-0 bottom-0 px-2 lg:hidden',
          'pb-[max(6px,calc(env(safe-area-inset-bottom)-18px))]',
          // Au-dessus du volet « Toutes les pages », jusqu'à la fin de sa fermeture.
          shortcutsOpen ? 'z-[90]' : 'z-40 transition-[z-index] delay-[280ms] duration-0',
        ].join(' ')}
      >
        <div
          className="
            pointer-events-auto mx-auto grid h-[66px] max-w-md grid-cols-5 items-center overflow-hidden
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
              shape={item.shape}
              label={item.label}
              badge={badges[item.page]}
              active={!shortcutsOpen && !onMenuPage && activeTab === item.tab}
              onClick={() => navigate(item.page)}
            />
          ))}
          <MobileTab
            shape={MORE_SHAPE}
            label="Plus"
            badge={hiddenAlert ? { text: '', description: 'une alerte à voir', alert: true } : undefined}
            active={shortcutsOpen || onMenuPage}
            expanded={shortcutsOpen}
            onClick={() => setShortcutsOpen(open => !open)}
          />
        </div>
      </nav>

      {/* ================================================
          Mobile : toutes les pages (bouton « Plus »)
         ================================================ */}
      <SidePanel
        open={shortcutsOpen}
        placement="bottom"
        title="Toutes les pages"
        onClose={() => setShortcutsOpen(false)}
      >
        <div className="space-y-3 pb-[76px]">
          {GROUPS.map((group, index) => {
            const items = index === GROUPS.length - 1 ? [...group.items, HELP_LINK] : group.items
            return (
              <section key={group.title} aria-label={group.title}>
                <h3 className="mb-1.5 text-[13px] font-semibold text-[var(--oc-muted)]">
                  {group.title}
                </h3>
                <div className="grid grid-cols-6 gap-2">
                  {items.map((item, position) => (
                    <MenuTile
                      key={item.page}
                      item={item}
                      span={sheetSpans(items.length, index === 0)[position]}
                      badge={badges[item.page]}
                      active={activePage === item.page}
                      onClick={() => navigate(item.page)}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      </SidePanel>


      {/* ================================================
          Profil, réglages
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
                count={item.page === 'admin' ? adminPending : 0}
                active={activePage === item.page}
                onClick={() => navigate(item.page)}
              />
            ))}
          </PanelGroup>

          <button
            type="button"
            onClick={() => {
              setAccountOpen(false)
              openFeedback()
            }}
            className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 text-left transition-colors hover:bg-[var(--oc-surface-hover)]"
          >
            <MessageSquareWarning className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[var(--oc-text)]">Signaler un problème ou une idée</span>
              <span className="block text-[13px] text-[var(--oc-muted)]">Écris à l’administrateur, il te répond ici.</span>
            </span>
          </button>

          <InstallCard />

          <div>
            <p className="mb-2 text-[13px] font-medium text-[var(--oc-muted)]">
              Thème
            </p>

            <div
              role="group"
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
      <Logo className="h-9 w-9" />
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
      <Logo className="h-8 w-8" />
      <span className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
        OpenCoach
      </span>
    </button>
  )
}


function groupOfPage(page: Page): string | null {
  return GROUPS.find(group => group.items.some(item => item.page === page))?.title ?? null
}


/** Groupe du menu latéral PC : titre qui s'ouvre (déplié) ou icône avec sa bulle (replié). */
function SidebarFolder({
  group,
  badges,
  activePage,
  collapsed,
  open,
  onToggle,
  onClose,
  onHover,
  onLeave,
  onNavigate,
}: {
  group: MenuGroup
  badges: MenuBadges
  activePage: Page
  collapsed: boolean
  open: boolean
  onToggle: () => void
  onClose: () => void
  onHover: (target: HTMLElement, label: string) => void
  onLeave: () => void
  onNavigate: (page: Page) => void
}) {
  const listId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [
    bubbleTop,
    setBubbleTop,
  ] = useState(0)
  const holdsActive = group.items.some(item => item.page === activePage)
  const alert = group.items.some(item => badges[item.page]?.alert)
  const label = alert && !open ? `${group.title}, à traiter` : group.title
  const bubble = collapsed && open
  // Toujours la dernière fonction, sans relancer l'effet (ni reprendre le focus) à chaque rendu.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // Bulle du menu replié : posée à droite de l'icône, focus sur sa première page,
  // fermée par Échap, un clic ailleurs ou le choix d'une page.
  useEffect(() => {
    if (!bubble) return
    const rect = toggleRef.current?.getBoundingClientRect()
    if (rect) setBubbleTop(Math.max(8, Math.min(rect.top - 6, window.innerHeight - 8 - (group.items.length * 40 + 44))))
    const frame = requestAnimationFrame(() => bubbleRef.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }))
    function onPointer(event: PointerEvent) {
      const target = event.target as Node
      if (!bubbleRef.current?.contains(target) && !toggleRef.current?.contains(target)) onCloseRef.current()
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      onCloseRef.current()
      toggleRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [bubble, group.items.length])

  return (
    <div>
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={collapsed ? label : undefined}
        onClick={onToggle}
        onMouseEnter={event => !open && onHover(event.currentTarget, label)}
        onMouseLeave={onLeave}
        className={[
          'relative flex h-10 shrink-0 items-center rounded-[12px] text-[15px] transition-colors',
          collapsed ? 'mx-auto w-12 justify-center' : 'w-full gap-3 px-3 text-left',
          collapsed && (holdsActive || open)
            ? 'bg-[var(--oc-nav-active-bg)] text-[var(--oc-nav-active-text)]'
            : 'text-[var(--oc-nav-text)] hover:bg-[var(--oc-nav-hover)]',
        ].join(' ')}
      >
        <DuoIcon shape={group.shape} className="h-5 w-5" tint="var(--oc-nav-tint)" tintOpacity={holdsActive ? 0.5 : 0.24} />
        {!collapsed && <span className="min-w-0 flex-1 truncate font-semibold">{group.title}</span>}
        {alert && !open && (
          <span
            aria-hidden="true"
            className={collapsed
              ? 'absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[var(--oc-nav-alert)]'
              : 'h-2 w-2 shrink-0 rounded-full bg-[var(--oc-nav-alert)]'}
          />
        )}
        {!collapsed && (
          <ChevronRight
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-[var(--oc-nav-muted)] transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
          />
        )}
      </button>

      {open && !collapsed && (
        <div id={listId} className="ml-[21px] mt-0.5 flex flex-col gap-0.5 border-l border-[var(--oc-nav-divider)] pl-2">
          {group.items.map(item => (
            <SidebarItem
              key={item.page}
              item={item}
              badge={badges[item.page]}
              collapsed={false}
              active={activePage === item.page}
              onHover={onHover}
              onLeave={onLeave}
              onClick={() => onNavigate(item.page)}
            />
          ))}
        </div>
      )}

      {bubble && (
        <div
          ref={bubbleRef}
          id={listId}
          role="group"
          aria-label={group.title}
          style={{ top: bubbleTop }}
          className="fixed left-[calc(5.5rem+8px)] z-[60] flex w-[15rem] flex-col gap-0.5 rounded-[16px] bg-[var(--oc-nav-bg)] p-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.35)] ring-1 ring-white/10"
        >
          <p className="px-3 pb-1 pt-1.5 text-[13px] font-semibold text-[var(--oc-nav-muted)]">{group.title}</p>
          {group.items.map(item => (
            <SidebarItem
              key={item.page}
              item={item}
              badge={badges[item.page]}
              collapsed={false}
              active={activePage === item.page}
              onHover={() => {}}
              onLeave={() => {}}
              onClick={() => onNavigate(item.page)}
            />
          ))}
        </div>
      )}
    </div>
  )
}


function SidebarGroup({
  title,
  collapsed,
  first = false,
  children,
}: {
  title: string
  collapsed: boolean
  /** Pages principales : ni titre ni trait au-dessus. */
  first?: boolean
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={title}>
      {!first && (collapsed
        ? <div aria-hidden="true" className="mx-auto my-3 h-px w-7 bg-[var(--oc-nav-divider)]" />
        : <p className="px-3 pb-1 pt-3 text-[13px] font-medium text-[var(--oc-nav-muted)]">{title}</p>)}
      <div className="flex flex-col gap-0.5">
        {children}
      </div>
    </div>
  )
}


function SidebarItem({
  item,
  badge,
  active,
  collapsed,
  onHover,
  onLeave,
  onClick,
}: {
  item: Pick<MenuItem, 'label' | 'shape'>
  badge?: MenuBadge
  active: boolean
  collapsed: boolean
  onHover: (target: HTMLElement, label: string) => void
  onLeave: () => void
  onClick: () => void
}) {
  const fullLabel = badge ? `${item.label}, ${badge.description}` : item.label
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed || badge ? fullLabel : undefined}
      onMouseEnter={event => onHover(event.currentTarget, fullLabel)}
      onMouseLeave={onLeave}
      onFocus={event => onHover(event.currentTarget, fullLabel)}
      onBlur={onLeave}
      onClick={onClick}
      className={[
        'relative flex h-[38px] shrink-0 items-center rounded-[12px] text-[15px] transition-colors',
        collapsed ? 'mx-auto w-12 justify-center' : 'w-full gap-3 px-3 text-left',
        active
          ? 'bg-[var(--oc-nav-active-bg)] font-semibold text-[var(--oc-nav-active-text)]'
          : 'font-medium text-[var(--oc-nav-text)]/85 hover:bg-[var(--oc-nav-hover)] hover:text-[var(--oc-nav-text)]',
      ].join(' ')}
    >
      <DuoIcon
        shape={item.shape}
        className={`h-5 w-5 ${active ? 'text-[var(--oc-nav-active-icon)]' : ''}`}
        tint="var(--oc-nav-tint)"
        tintOpacity={active ? 0.5 : 0.24}
      />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {badge && (collapsed
        ? badge.alert && <span aria-hidden="true" className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[var(--oc-nav-alert)]" />
        : (
          <span
            className={[
              'rounded-full px-2 py-0.5 text-[13px] font-semibold leading-[18px] tabular-nums',
              badge.alert
                ? 'bg-[var(--oc-nav-alert)] text-[var(--oc-nav-alert-text)]'
                : 'bg-[var(--oc-nav-divider)] text-[var(--oc-nav-text)]',
            ].join(' ')}
          >
            {badge.text}
          </span>
        ))}
    </button>
  )
}


function MobileTab({
  shape,
  label,
  badge,
  active,
  expanded,
  onClick,
}: {
  shape: DuoShape
  label: string
  badge?: MenuBadge
  active: boolean
  expanded?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-current={active && expanded === undefined ? 'page' : undefined}
      aria-expanded={expanded}
      aria-label={badge ? `${label}, ${badge.description}` : undefined}
      onClick={onClick}
      className={[
        'relative flex h-full flex-col items-center justify-center gap-[5px] transition-colors',
        active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={[
          'absolute top-0 h-[3px] rounded-b-[3px] bg-[var(--oc-accent)] transition-[width] duration-200',
          active ? 'w-[26px]' : 'w-0',
        ].join(' ')}
      />
      <span className="relative">
        <DuoIcon
          shape={shape}
          className="h-6 w-6"
          strokeWidth={active ? 2 : 1.8}
          tintOpacity={active ? 0.28 : 0}
        />
        {badge && <TabBadge badge={badge} />}
      </span>
      <span
        className={[
          'whitespace-nowrap text-[13px] leading-none tracking-[-0.03em]',
          active ? 'font-bold' : 'font-medium',
        ].join(' ')}
      >
        {label}
      </span>
    </button>
  )
}


/** Pastille posée sur l'icône d'un onglet : point seul, ou court texte. */
function TabBadge({ badge }: { badge: MenuBadge }) {
  const color = badge.alert
    ? 'bg-[var(--oc-nav-alert)] text-[var(--oc-nav-alert-text)]'
    : 'bg-[var(--oc-accent-solid)] text-white'
  // Texte de plus de deux signes (« Auj. ») : un point suffit, le détail est lu à voix haute.
  if (!badge.text || badge.text.length > 2) {
    return <span aria-hidden="true" className={`absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--oc-surface)] ${color}`} />
  }
  return (
    <span aria-hidden="true" className={`absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[13px] font-bold leading-none tabular-nums ring-2 ring-[var(--oc-surface)] ${color}`}>
      {badge.text}
    </span>
  )
}


const SPAN_CLASS = { 2: 'col-span-2', 3: 'col-span-3', 6: 'col-span-6' } as const

function MenuTile({
  item,
  span,
  badge,
  active,
  onClick,
}: {
  item: MenuItem
  /** Colonnes occupées sur la grille de 6 du volet. */
  span: 2 | 3 | 6
  badge?: MenuBadge
  active: boolean
  onClick: () => void
}) {
  // Tuile compacte (icône au-dessus du nom), trois par ligne : toutes les pages tiennent sans défiler.
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={badge?.alert ? `${item.label}, ${badge.description}` : undefined}
      className={[
        SPAN_CLASS[span],
        'relative flex min-h-[70px] min-w-0 flex-col items-center justify-center gap-1 rounded-[16px] px-1.5 py-2 text-center transition-colors',
        active
          ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
          : 'bg-[var(--oc-surface-muted)] text-[var(--oc-text)] active:bg-[var(--oc-surface-hover)]',
      ].join(' ')}
    >
      <DuoIcon shape={item.shape} className="h-6 w-6 text-[var(--oc-accent)]" strokeWidth={1.7} />
      <span className="line-clamp-2 w-full break-words text-[13px] font-semibold leading-[16px] tracking-[-0.01em]">
        {item.label}
      </span>
      {/* Alerte seulement, en simple point orange : les infos (J-42…) ne s'affichent pas ici. */}
      {badge?.alert && (
        <span
          aria-hidden="true"
          className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-[var(--oc-nav-alert)] shadow-[0_0_0_2px_var(--oc-surface-muted),0_0_8px_2px_color-mix(in_srgb,var(--oc-nav-alert)_70%,transparent)]"
        />
      )}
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
  count = 0,
  active,
  onClick,
}: {
  item: MenuItem
  count?: number
  active: boolean
  onClick: () => void
}) {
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
      <DuoIcon
        shape={item.shape}
        className={`h-5 w-5 ${active ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}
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

      {count > 0 && (
        <>
          <span
            aria-hidden="true"
            className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--oc-nav-alert)] px-1.5 text-[13px] font-bold tabular-nums text-[var(--oc-nav-alert-text)]"
          >
            {count > 99 ? '99+' : count}
          </span>
          <span className="sr-only">, {count} à traiter</span>
        </>
      )}

      <ChevronRight
        aria-hidden="true"
        className="h-4 w-4 text-[var(--oc-muted-soft)]"
      />
    </button>
  )
}


/** Nom lu par les lecteurs d'écran : notifications non lues et ce qui attend l'administrateur. */
function profileLabel(name: string, unread: number, adminPending: number): string {
  const parts: string[] = []
  if (unread > 0) parts.push(`${unread} notification${unread > 1 ? 's' : ''} non lue${unread > 1 ? 's' : ''}`)
  if (adminPending > 0) parts.push(`${adminPending} à traiter dans l’Administration`)
  return parts.length ? `${name}, ${parts.join(', ')}` : name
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
      aria-pressed={active}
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
  ring,
}: {
  avatar?: string
  initials: string
  size?: 'small' | 'normal'
  unread?: number
  /** Fond sur lequel est posée la photo : l'anneau de la bulle reprend sa couleur. */
  ring: 'nav' | 'page'
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <AvatarImage avatar={avatar} initials={initials} size={size} />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className={`
            absolute -right-2 -top-1.5 flex h-5 min-w-5
            items-center justify-center rounded-full
            border-2 bg-[var(--oc-nav-alert)]
            px-1 text-[13px] font-bold leading-none tabular-nums text-[var(--oc-nav-alert-text)]
            ${ring === 'nav' ? 'border-[var(--oc-nav-bg)]' : 'border-[var(--oc-page)]'}
          `}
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
