import { OfflineBanner } from './modules/pwa/OfflineBanner'
import { APP_REFRESH_EVENT, syncThemeColor } from './modules/pwa/appGestures'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'

import { BudgetPanelHost } from './modules/budget/BudgetPanelHost'
import { CoachIaLauncher } from './modules/coachIa/CoachIaLauncher'
import { BackToTop } from './components/ui/BackToTop'
import { SearchHost } from './modules/search/SearchHost'
import { FeedbackHost } from './modules/feedback/FeedbackHost'
import { WelcomeGuide } from './modules/pwa/WelcomeGuide'
import { welcomeDone } from './modules/pwa/welcome'
import {
  useToast,
} from './components/ui/ToastProvider'

import {
  AppNavigation,
} from './components/navigation/AppNavigation'

import { AppShellSkeleton, PageSkeleton, TodaySkeleton } from './components/feedback/Skeletons'
import { rememberScroll, restoreScroll, scrollToTop, startScrollMemory } from './core/navigation/scrollMemory'

import {
  loadAthleteProfile,
  useAthleteProfile,
} from './core/profile'

import { TrainingProvider } from './modules/training/trainingStore'
import { openSessionPage } from './modules/training/sessionRoute'
import { RaceProvider } from './modules/races/raceStore'
import { logout as logoutOpenCoach } from './modules/auth'
import { fetchAccount } from './modules/auth/api'

import {
  pageFromLocation,
  pathForPage,
  type Page,
} from './app/routes'

/**
 * Les pages sont chargées à la demande : le premier écran ne télécharge
 * pas les modules non visités (activités, météo, santé, réglages, etc.).
 */
const TodayPage = lazy(() => import('./modules/today/TodayPage').then(module => ({ default: module.TodayPage })))
const loadCoachPage = () => import('./modules/coach/CoachPage')
const CoachPage = lazy(() => loadCoachPage().then(module => ({ default: module.CoachPage })))
const Profile = lazy(() => import('./modules/profile/Profile').then(module => ({ default: module.Profile })))
const PersonalProfile = lazy(() => import('./modules/profile/PersonalProfile').then(module => ({ default: module.PersonalProfile })))
const loadTrainingPage = () => import('./modules/training/TrainingPage')
const TrainingPage = lazy(() => loadTrainingPage().then(module => ({ default: module.TrainingPage })))
const loadRacePage = () => import('./modules/races/RacePage')
const RacePage = lazy(() => loadRacePage().then(module => ({ default: module.RacePage })))
const loadActivityPage = () => import('./modules/activities/ActivityPage')
const ActivityPage = lazy(() => loadActivityPage().then(module => ({ default: module.ActivityPage })))
const loadFeelingPage = () => import('./modules/feeling/FeelingPage')
const FeelingPage = lazy(() => loadFeelingPage().then(module => ({ default: module.FeelingPage })))
const Settings = lazy(() => import('./modules/settings').then(module => ({ default: module.Settings })))
const WeatherPage = lazy(() => import('./modules/weather/WeatherPage').then(module => ({ default: module.WeatherPage })))
const loadHealthPage = () => import('./modules/health/HealthPage')
const HealthPage = lazy(() => loadHealthPage().then(module => ({ default: module.HealthPage })))
const LevelPage = lazy(() => import('./modules/level/LevelPage').then(module => ({ default: module.LevelPage })))
const SeasonReviewPage = lazy(() => import('./modules/season/SeasonReviewPage').then(module => ({ default: module.SeasonReviewPage })))
const NavigationPage = lazy(() => import('./modules/navigation/NavigationPage').then(module => ({ default: module.NavigationPage })))
const EquipmentPage = lazy(() => import('./modules/equipment/EquipmentPage').then(module => ({ default: module.EquipmentPage })))
const NutritionPage = lazy(() => import('./modules/nutrition/NutritionPage').then(module => ({ default: module.NutritionPage })))
const BudgetPage = lazy(() => import('./modules/budget/BudgetPage').then(module => ({ default: module.BudgetPage })))
const DocumentsPage = lazy(() => import('./modules/documents/DocumentsPage').then(module => ({ default: module.DocumentsPage })))
const RemindersPage = lazy(() => import('./modules/reminders/RemindersPage').then(module => ({ default: module.RemindersPage })))
const StrengthPage = lazy(() => import('./modules/strength/StrengthPage').then(module => ({ default: module.StrengthPage })))
const LibraryPage = lazy(() => import('./modules/library/LibraryPage').then(module => ({ default: module.LibraryPage })))
const AdminPage = lazy(() => import('./modules/admin/AdminPage').then(module => ({ default: module.AdminPage })))
const HelpPage = lazy(() => import('./modules/help/HelpPage').then(module => ({ default: module.HelpPage })))
const NotificationsPage = lazy(() => import('./modules/notifications/NotificationsPage').then(module => ({ default: module.NotificationsPage })))

/**
 * Pages les plus ouvertes, téléchargées en arrière-plan quand l'appli est au repos :
 * leur premier affichage est immédiat (pas d'attente du fichier au premier clic).
 */
function prefetchMainPages(): void {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (connection?.saveData) return
  const run = () => {
    for (const load of [loadTrainingPage, loadActivityPage, loadHealthPage, loadCoachPage, loadRacePage, loadFeelingPage]) void load().catch(() => undefined)
  }
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 })
  else globalThis.setTimeout(run, 2500)
}


type Theme = 'light' | 'dark' | 'system'

interface BuildInfo {
  application: string
  version: string
  commit: string
  built_at: string
}


function App() {
  const {
    toast,
  } = useToast()

  const [page, setPage] = useState<Page>(
    () => pageFromLocation(window.location),
  )

  /*
   * Une adresse par écran : naviguer ajoute une entrée à l'historique,
   * le geste retour du téléphone revient à l'écran précédent.
   */
  const navigate = useCallback(
    (
      nextPage: Page,
      search = '',
    ) => {
      const target =
        `${pathForPage(nextPage)}${search}`

      if (
        `${window.location.pathname}${window.location.search}`
        !== target
      ) {
        rememberScroll()
        window.history.pushState(
          null,
          '',
          target,
        )
        // Les écrans à sous-pages (une course, une sortie) suivent l'adresse.
        window.dispatchEvent(new PopStateEvent('popstate'))
        // Une autre page ouverte depuis le menu commence en haut (retoucher l'onglet
        // ouvert garde sa remontée en douceur).
        window.requestAnimationFrame(scrollToTop)
      }

      setPage(nextPage)
    },
    [],
  )

  useEffect(() => {
    startScrollMemory()
    function syncWithLocation(event?: Event) {
      setPage(
        pageFromLocation(window.location),
      )
      // Vrai retour arrière ou en avant (pas un changement d'adresse fait par l'appli) :
      // la page revient à la hauteur où tu l'avais laissée.
      if (event?.isTrusted) restoreScroll()
    }

    window.addEventListener(
      'popstate',
      syncWithLocation,
    )

    return () => {
      window.removeEventListener(
        'popstate',
        syncWithLocation,
      )
    }
  }, [])

  const profile = useAthleteProfile()
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [
    buildInfo,
    setBuildInfo,
  ] = useState<BuildInfo | null>(
    null,
  )
  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('opencoach-theme')

      if (
        savedTheme === 'light' ||
        savedTheme === 'dark' ||
        savedTheme === 'system'
      ) {
        return savedTheme
      }

      return 'system'
  })

  // Statut administrateur : affiche le lien vers la page Administration.
  useEffect(() => {
    let active = true
    fetchAccount()
      .then(account => { if (active) setIsAdmin(account.is_admin) })
      .catch(() => { /* lien masqué si le compte est illisible */ })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let mounted = true

    loadAthleteProfile()
      .catch((reason: unknown) => {
        if (!mounted) {
          return
        }

        setError(
          reason instanceof Error
            ? reason.message
            : 'Impossible de charger le profil.',
        )
      })
      .finally(() => {
        if (mounted) {
          setLoading(false)
          prefetchMainPages()
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    void fetch(
      '/version.json',
      {
        cache: 'no-store',
      },
    )
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            'Version indisponible.',
          )
        }

        return response.json()
      })
      .then((data: BuildInfo) => {
        if (!cancelled) {
          setBuildInfo(
            data,
          )
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBuildInfo(
            null,
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [])



  /*
   * Onboarding Web Push.
   *
   * Aucun prompt natif n'est déclenché
   * automatiquement.
   *
   * Le toast propose simplement d'ouvrir
   * Réglages afin que l'utilisateur active
   * volontairement les notifications.
   */
  useEffect(() => {
    let cancelled = false

    const timer =
      window.setTimeout(
        () => {
          void (
            async () => {
              if (cancelled) {
                return
              }


              if (
                !(
                  'Notification'
                  in window
                )
                || !(
                  'PushManager'
                  in window
                )
                || !(
                  'serviceWorker'
                  in navigator
                )
              ) {
                return
              }


              // L'écran de bienvenue s'en charge à la première connexion.
              if (!welcomeDone()) {
                return
              }


              /*
               * Permission explicitement refusée :
               * ne pas reproposer à chaque démarrage.
               */
              if (
                Notification.permission
                === 'denied'
              ) {
                return
              }


              try {
                const registration =
                  await navigator
                    .serviceWorker
                    .ready

                const subscription =
                  await registration
                    .pushManager
                    .getSubscription()


                /*
                 * Cet appareil est déjà configuré.
                 */
                if (
                  subscription
                ) {
                  return
                }
              } catch {
                /*
                 * Si le contrôle échoue, ne pas
                 * afficher un onboarding trompeur.
                 */
                return
              }


              if (cancelled) {
                return
              }


              /*
               * Marqueur de session uniquement.
               *
               * Le toast ne sera pas affiché
               * plusieurs fois pendant la même
               * utilisation d'OpenCoach.
               *
               * Au prochain démarrage, il pourra
               * revenir tant que les notifications
               * ne sont pas activées.
               */
              if (
                sessionStorage.getItem(
                  'opencoach-notification-onboarding',
                )
                === 'shown'
              ) {
                return
              }


              sessionStorage.setItem(
                'opencoach-notification-onboarding',
                'shown',
              )


              toast({
                type: 'info',

                title:
                  'Activer les notifications ?',

                message:
                  'Reçois les séances, alertes '
                  + 'et informations importantes '
                  + 'd’OpenCoach sur cet appareil.',

                duration: null,

                actionLabel:
                  'Réglages',

                onAction: () => {
                  navigate(
                    'settings',
                  )
                },
              })
            }
          )()
        },
        1500,
      )


    return () => {
      cancelled = true

      window.clearTimeout(
        timer,
      )
    }
  }, [
    navigate,
    toast,
  ])



  useEffect(() => {
    const root = document.documentElement

    if (theme === 'system') {
      const prefersDark = window.matchMedia(
        '(prefers-color-scheme: dark)',
      ).matches

      root.setAttribute(
        'data-theme',
        prefersDark ? 'dark' : 'light',
      )
    } else {
      root.setAttribute('data-theme', theme)
    }

    localStorage.setItem('opencoach-theme', theme)
    syncThemeColor()
  }, [theme])

  // Tirer pour rafraîchir (application installée) : la page est remontée et relit ses données.
  const [refreshKey, setRefreshKey] = useState(0)
  useEffect(() => {
    function refresh() { setRefreshKey(key => key + 1) }
    window.addEventListener(APP_REFRESH_EVENT, refresh)
    return () => window.removeEventListener(APP_REFRESH_EVENT, refresh)
  }, [])

  if (loading) {
    return (
      <AppShellSkeleton page={page} />
    )
  }


  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--oc-page)] px-4">
        <div
          className="
            max-w-xl
            rounded-[14px]
            border
            border-rose-500/20
            bg-rose-500/[0.05]
            p-4
            text-rose-700
            dark:border-rose-400/20
            dark:bg-rose-400/[0.05]
            dark:text-rose-300
          "
        >
          <div>
            <h1 className="font-semibold">
              Impossible de charger OpenCoach
            </h1>
            <p className="mt-1 text-sm">
              {error}
            </p>
            <p className="mt-2 text-[13px] opacity-80">
              Réessaie dans quelques instants.
            </p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <RaceProvider>
      <TrainingProvider>
        <div className="min-h-screen bg-[var(--oc-page)] pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-[var(--oc-sidebar-offset)] lg:transition-[padding] lg:duration-200">

          <AppNavigation
            activePage={page}
            firstName={
              profile.identity.firstName
            }
            lastName={
              profile.identity.lastName
            }
            avatar={
              profile.identity.avatar
            }
            theme={theme}
            isAdmin={isAdmin}
            version={
              buildInfo?.version
            }
            commit={
              buildInfo?.commit
            }
            onNavigate={(nextPage) => {
              navigate(nextPage)
            }}
            onThemeChange={(nextTheme) => {
              setTheme(nextTheme)
            }}
            onLogout={() => {
              void logoutOpenCoach()
                .finally(() => {
                  window.location.reload()
                })
            }}
          />


          <OfflineBanner />

          <Suspense fallback={page === 'dashboard' ? <TodaySkeleton /> : <PageSkeleton />}>
            <div key={`${page}-${refreshKey}`} id="contenu" tabIndex={-1} className="oc-page-enter focus:outline-none">
            {page === 'dashboard' && (
              <TodayPage
                onOpenSession={(session) => openSessionPage(session.id)}
                onOpenPlan={() => navigate('training')}
                onOpenCoach={() => navigate('coach')}
                onOpenFitness={() => navigate('health')}
                onOpenRaces={() => navigate('races')}
                onOpenWeather={() => navigate('weather')}
                onOpenFeeling={() => navigate('feeling')}
              />
            )}
            {page === 'coach' && <CoachPage />}
            {page === 'training' && <TrainingPage />}
            {page === 'feeling' && <FeelingPage />}
            {page === 'activities' && <ActivityPage />}
            {page === 'races' && <RacePage />}
            {page === 'weather' && <WeatherPage />}
            {page === 'health' && <HealthPage onOpenFeeling={() => navigate('feeling')} onOpenLevel={() => navigate('level')} />}
            {page === 'level' && <LevelPage onOpenHealth={() => navigate('health')} />}
            {page === 'notifications' && <NotificationsPage />}
            {page === 'library' && <LibraryPage />}
            {page === 'strength' && <StrengthPage />}
            {page === 'equipment' && <EquipmentPage />}
            {page === 'navigation' && <NavigationPage />}
            {page === 'nutrition' && <NutritionPage />}
            {page === 'budget' && <BudgetPage />}
            {page === 'reminders' && <RemindersPage />}
            {page === 'season' && <SeasonReviewPage />}
            {page === 'profile-personal' && <PersonalProfile />}
            {page === 'profile-sport' && <Profile />}
            {page === 'documents' && <DocumentsPage />}
            {page === 'settings' && <Settings theme={theme} onThemeChange={setTheme} />}
            {page === 'admin' && <AdminPage />}
            {page === 'help' && <HelpPage isAdmin={isAdmin} />}
            </div>
          </Suspense>

          <BudgetPanelHost />
          <CoachIaLauncher />
          <BackToTop />
          <SearchHost isAdmin={isAdmin} />
          <FeedbackHost />
          <WelcomeGuide />

        </div>
      </TrainingProvider>
    </RaceProvider>
  )
}


export default App
