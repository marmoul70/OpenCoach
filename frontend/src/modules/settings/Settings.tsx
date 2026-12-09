import {
  Activity,
  Bell,
  CalendarDays,
  ChevronRight,
  Database,
  FileArchive,
  Users,
  Link2,
  ListChecks,
  MapPin,
  type LucideIcon,
} from 'lucide-react'

import { PageHeader } from '../../design-system/components/PageHeader'
import {
  useEffect,
  useState,
} from 'react'

import {
  fetchAccount,
} from '../auth/api'

import {
  useAthleteProfile,
} from '../../core/profile'

import { AccountsSection } from './AccountsSection'
import { CalendarSection } from './CalendarSection'
import { StravaArchiveSection } from './StravaArchiveSection'

import {
  BackupSection,
} from './BackupSection'

import {
  NotificationsSection,
} from './NotificationsSection'

import {
  TasksSection,
} from './TasksSection'

import {
  LocationWidget,
} from './LocationWidget'

import {
  IntervalsSection,
} from './IntervalsSection'

import {
  CorosSection,
} from './CorosSection'


type SettingsPage =
  | 'location'
  | 'intervals'
  | 'coros'
  | 'notifications'
  | 'strava'
  | 'tasks'
  | 'calendar'
  | 'backup'
  | 'accounts'


interface SettingsNavigationItem {
  id: SettingsPage
  label: string
  shortLabel: string
  description: string
  group: string
  icon: LucideIcon
}


const SETTINGS_NAVIGATION:
SettingsNavigationItem[] = [
  {
    id: 'location',
    label: 'Localisation',
    shortLabel: 'Localisation',
    description:
      'Lieu utilisé pour la météo et le contexte.',
    group: 'Général',
    icon: MapPin,
  },
  {
    id: 'coros',
    label: 'COROS',
    shortLabel: 'COROS',
    description:
      'Connexion et import des données de la montre.',
    group: 'Connexions',
    icon: Activity,
  },
  {
    id: 'intervals',
    label: 'Intervals.icu',
    shortLabel: 'Intervals',
    description:
      'Connexion et synchronisation des données.',
    group: 'Connexions',
    icon: Link2,
  },
  {
    id: 'strava',
    label: 'Strava',
    shortLabel: 'Strava',
    description:
      'Import en lot : archive Strava, fichiers ZIP ou FIT.',
    group: 'Connexions',
    icon: FileArchive,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    shortLabel: 'Notifications',
    description:
      'Canaux et préférences de communication.',
    group: 'Automatisation',
    icon: Bell,
  },
  {
    id: 'calendar',
    label: 'Agenda des courses',
    shortLabel: 'Agenda',
    description:
      'Tes courses dans l’agenda du téléphone.',
    group: 'Automatisation',
    icon: CalendarDays,
  },
  {
    id: 'tasks',
    label: 'Tâches',
    shortLabel: 'Tâches',
    description:
      'Actions automatiques exécutées par OpenCoach.',
    group: 'Automatisation',
    icon: ListChecks,
  },
  {
    id: 'backup',
    label: 'Données & sauvegarde',
    shortLabel: 'Données',
    description:
      'Sauvegardes, export et restauration.',
    group: 'Données',
    icon: Database,
  },
  {
    id: 'accounts',
    label: 'Comptes',
    shortLabel: 'Comptes',
    description:
      'Créer, désactiver les comptes et redéfinir un PIN.',
    group: 'Administration',
    icon: Users,
  },
]


const ADMIN_PAGES =
  new Set<SettingsPage>([
    'backup',
    'accounts',
  ])


export function Settings() {
  const profile =
    useAthleteProfile()

  const [
    activePage,
    setActivePage,
  ] = useState<SettingsPage>(
    'location',
  )

  const [
    isAdmin,
    setIsAdmin,
  ] = useState(false)

  useEffect(() => {
    let cancelled = false

    void fetchAccount()
      .then((account) => {
        if (!cancelled) {
          setIsAdmin(account.is_admin)
        }
      })
      .catch(() => {
        // Sans compte chargé, les sections admin restent masquées.
      })

    return () => {
      cancelled = true
    }
  }, [])

  // Les sauvegardes contiennent les secrets de l'instance :
  // la section n'est proposée qu'à l'administrateur.
  const navigation =
    SETTINGS_NAVIGATION.filter(
      item =>
        isAdmin
        || !ADMIN_PAGES.has(item.id),
    )

  const activeItem =
    navigation.find(
      item =>
        item.id === activePage,
    )
    ?? navigation[0]


  return (
    <main
      className="
        oc-app-shell
        min-h-screen
      "
    >
      <div
        className="
          mx-auto
          max-w-[1380px]
          px-3
          py-4
          sm:px-5
          lg:px-5
          lg:py-[18px]
        "
      >

        {/* =================================================
            PAGE HEADER
            ================================================= */}

        <PageHeader eyebrow="Configuration" title="Réglages" description="Configure les services, automatisations et données OpenCoach." />


        {/* =================================================
            MOBILE NAVIGATION
            ================================================= */}

        <nav
          className="
            -mx-3
            mb-3
            overflow-x-auto
            px-3
            pb-1
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
            lg:hidden
          "
          aria-label="
            Navigation des réglages
          "
        >
          <div
            className="
              flex
              w-max
              gap-1.5
            "
          >
            {navigation.map(
              item => (
                <MobileNavigationButton
                  key={item.id}
                  item={item}
                  active={
                    item.id
                    === activePage
                  }
                  onClick={() =>
                    setActivePage(
                      item.id,
                    )
                  }
                />
              ),
            )}
          </div>
        </nav>


        {/* =================================================
            DESKTOP LAYOUT
            ================================================= */}

        <div
          className="
            grid
            gap-3
            lg:grid-cols-[220px_minmax(0,1fr)]
          "
        >

          {/* SIDEBAR */}

          <aside
            className="
              hidden
              self-start
              overflow-hidden
              rounded-[14px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface)]
              p-2
              shadow-[0_1px_2px_rgba(15,23,42,0.025)]
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]
              lg:block
            "
          >
            <SettingsNavigation
              items={navigation}
              activePage={
                activePage
              }
              onChange={
                setActivePage
              }
            />
          </aside>


          {/* ACTIVE PANEL */}

          <section
            className="
              min-w-0
              overflow-hidden
              rounded-[14px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface)]
              shadow-[0_1px_2px_rgba(15,23,42,0.025)]
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]
            "
          >

            {/* PANEL HEADER */}

            <div
              className="
                border-b
                border-[var(--oc-border)]
                px-4
                py-3.5
                dark:border-[var(--oc-border)]
                sm:px-5
              "
            >
              <div
                className="
                  flex
                  items-start
                  gap-3
                "
              >
                <div
                  className="
                    flex
                    h-9
                    w-9
                    shrink-0
                    items-center
                    justify-center
                    rounded-[10px]
                    bg-[var(--oc-accent-soft)]
                    text-[var(--oc-accent)]
                   
                   
                  "
                >
                  <activeItem.icon
                    className="
                      h-4
                      w-4
                    "
                  />
                </div>

                <div>
                  <p
                    className="
                      oc-page-eyebrow
                    "
                  >
                    {activeItem.group}
                  </p>

                  <h2
                    className="
                      mt-0.5
                      oc-type-card-title
                    "
                  >
                    {activeItem.label}
                  </h2>

                  <p
                    className="
                      mt-1
                      oc-type-secondary
                    "
                  >
                    {
                      activeItem.description
                    }
                  </p>
                </div>
              </div>
            </div>


            {/* CONTENT */}

            <div
              className="
                settings-hub-content
                p-3
                sm:p-4
              "
            >
              {
                renderSettingsPage(
                  activeItem.id,
                  profile.location,
                )
              }
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}


function SettingsNavigation({
  items,
  activePage,
  onChange,
}: {
  items: SettingsNavigationItem[]

  activePage: SettingsPage

  onChange: (
    page: SettingsPage,
  ) => void
}) {
  let previousGroup:
    string | null = null

  return (
    <nav
      aria-label="
        Navigation des réglages
      "
    >
      {items.map(
        item => {
          const Icon =
            item.icon

          const groupChanged =
            previousGroup
            !== item.group

          previousGroup =
            item.group

          return (
            <div
              key={item.id}
            >
              {groupChanged && (
                <p
                  className="
                    mb-1
                    mt-3
                    px-2
                    text-[13px]
                    font-bold
                                                            text-[var(--oc-muted-soft)]
                    first:mt-1
                    dark:text-[var(--oc-text-secondary)]
                  "
                >
                  {item.group}
                </p>
              )}

              <button
                type="button"
                onClick={() =>
                  onChange(
                    item.id,
                  )
                }
                className={[
                  (
                    'group flex w-full '
                    + 'items-center gap-2.5 '
                    + 'rounded-[9px] '
                    + 'px-2.5 py-2 '
                    + 'text-left transition'
                  ),
                  (
                    activePage
                    === item.id
                  )
                    ? (
                        'bg-[var(--oc-accent-soft)] '
                        + 'text-[var(--oc-accent)] '
                        + ' '
                        + ''
                      )
                    : (
                        'text-[var(--oc-muted)] '
                        + 'hover:bg-[var(--oc-surface-muted)] '
                        + 'hover:text-[var(--oc-text)] '
                        + 'dark:text-[var(--oc-muted-soft)] '
                        + 'dark:hover:bg-[var(--oc-surface-hover)] '
                        + ''
                      ),
                ].join(' ')}
              >
                <Icon
                  className="
                    h-3.5
                    w-3.5
                    shrink-0
                  "
                />

                <span
                  className="
                    min-w-0
                    flex-1
                  "
                >
                  <span
                    className="
                      block
                      truncate
                      text-[13px]
                      font-semibold
                    "
                  >
                    {item.label}
                  </span>
                </span>

                <ChevronRight
                  className={[
                    (
                      'h-3 w-3 '
                      + 'shrink-0 '
                      + 'transition'
                    ),
                    (
                      activePage
                      === item.id
                    )
                      ? (
                          'text-[var(--oc-accent)]'
                        )
                      : (
                          'text-[var(--oc-muted-soft)] '
                          + 'group-hover:text-[var(--oc-muted-soft)] '
                          + 'dark:text-[var(--oc-text-secondary)]'
                        ),
                  ].join(' ')}
                />
              </button>
            </div>
          )
        },
      )}
    </nav>
  )
}


function MobileNavigationButton({
  item,
  active,
  onClick,
}: {
  item: SettingsNavigationItem
  active: boolean
  onClick: () => void
}) {
  const Icon =
    item.icon

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        (
          'flex h-9 items-center '
          + 'gap-1.5 whitespace-nowrap '
          + 'rounded-[9px] border '
          + 'px-2.5 '
          + 'text-[13px] '
          + 'font-semibold transition'
        ),
        active
          ? (
              'border-[var(--oc-accent)]/30 '
              + 'bg-[var(--oc-accent-soft)] '
              + 'text-[var(--oc-accent)] '
              + ' '
              + ''
            )
          : (
              'border-[var(--oc-border)] '
              + 'bg-[var(--oc-surface)] '
              + 'text-[var(--oc-muted-soft)] '
              + 'dark:border-[var(--oc-border)] '
              + 'dark:bg-[var(--oc-surface)] '
              + 'dark:text-[var(--oc-muted)]'
            ),
      ].join(' ')}
    >
      <Icon
        className="
          h-3.5
          w-3.5
        "
      />

      {item.shortLabel}
    </button>
  )
}


function renderSettingsPage(
  page: SettingsPage,
  location: {
    name?: string
    latitude?: number
    longitude?: number
  },
) {
  switch (page) {
    case 'coros':
      return (
        <CorosSection />
      )

    case 'intervals':
      return (
        <IntervalsSection />
      )

    case 'notifications':
      return (
        <NotificationsSection />
      )

    case 'strava':
      return (
        <StravaArchiveSection />
      )

    case 'calendar':
      return (
        <CalendarSection />
      )

    case 'tasks':
      return (
        <TasksSection />
      )

    case 'backup':
      return (
        <BackupSection />
      )

    case 'accounts':
      return (
        <AccountsSection />
      )

    default:
      return (
        <LocationWidget
          location={location}
        />
      )
  }
}
