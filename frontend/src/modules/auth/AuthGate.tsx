import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import {
  Archive,
  Plus,
  RefreshCcw,
  Upload,
  WifiOff,
} from 'lucide-react'

import {
  OpenCoachLoadingScreen,
} from '../../components/feedback/OpenCoachLoadingScreen'
import { AppShellSkeleton } from '../../components/feedback/Skeletons'
import { pageFromLocation } from '../../app/routes'

import {
  checkSession,
  needsInitialSetup,
  restoreInitialBackup,
} from './api'
import { RESTORED_KEY } from './restoredNotice'
import { invitationTokenFromPath, isInvitationRequestPath } from '../invitations/invitationApi'
import { BACKUP_FILE_ACCEPT, isEncryptedBackup } from '../../core/backup/encryptedBackup'
import { ErrorText } from '../../components/ui/ErrorText'


type AuthView = 'first-install' | 'login' | 'create-account' | 'request-invitation' | 'invitation'

/** Vue d'arrivée sans session : lien d'invitation, demande d'invitation (`/invitation`), sinon connexion. */
function startView(initialSetup: boolean): AuthView {
  if (initialSetup) return 'first-install'
  if (isInvitationRequestPath(window.location.pathname)) return 'request-invitation'
  return invitationTokenFromPath(window.location.pathname) ? 'invitation' : 'login'
}

/** Quitte l'adresse d'une invitation ou d'une demande (retour à la connexion). */
function leaveInvitationPath() {
  const path = window.location.pathname
  if (invitationTokenFromPath(path) || isInvitationRequestPath(path)) window.history.replaceState(null, '', '/')
}

// Écrans de connexion chargés seulement quand il faut se connecter.
const CreateAccountPage = lazy(() => import('./CreateAccountPage').then(module => ({ default: module.CreateAccountPage })))
const LoginPage = lazy(() => import('./LoginPage').then(module => ({ default: module.LoginPage })))
const RequestInvitationPage = lazy(() => import('../invitations/RequestInvitationPage').then(module => ({ default: module.RequestInvitationPage })))
const InvitationLinkPage = lazy(() => import('../invitations/InvitationLinkPage').then(module => ({ default: module.InvitationLinkPage })))


type AuthState =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'offline'


export function AuthGate({
  children,
}: {
  children: ReactNode
}) {
  const [
    state,
    setState,
  ] = useState<AuthState>(
    'loading',
  )

  const [needsSetup, setNeedsSetup] = useState(false)
  const [authView, setAuthView] = useState<AuthView>('login')


  const checkAuthentication =
    useCallback(
      async () => {
        setState(
          'loading',
        )

        try {
          const authenticated = await checkSession()
          if (!authenticated) {
            const initialSetup = await needsInitialSetup()
            setNeedsSetup(initialSetup)
            setAuthView(startView(initialSetup))
          }
          setState(authenticated ? 'authenticated' : 'unauthenticated')
        } catch {
          setState(
            'offline',
          )
        }
      },
      [],
    )


  useEffect(() => {
    let cancelled = false

    void checkSession()
      .then(async (authenticated) => {
        if (!authenticated) {
          const initialSetup = await needsInitialSetup()
          if (!cancelled) {
            setNeedsSetup(initialSetup)
            setAuthView(startView(initialSetup))
          }
        }
        if (!cancelled) {
          setState(authenticated ? 'authenticated' : 'unauthenticated')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState(
            'offline',
          )
        }
      })

    function handleOffline() {
      setState(
        'offline',
      )
    }

    function handleOnline() {
      void checkAuthentication()
    }

    window.addEventListener(
      'offline',
      handleOffline,
    )

    window.addEventListener(
      'online',
      handleOnline,
    )

    return () => {
      cancelled = true

      window.removeEventListener(
        'offline',
        handleOffline,
      )

      window.removeEventListener(
        'online',
        handleOnline,
      )
    }
  }, [
    checkAuthentication,
  ])


  if (
    state === 'loading'
  ) {
    // Vérification de la session : la forme de l'appli apparaît déjà.
    return (
      <AppShellSkeleton page={pageFromLocation(window.location)} />
    )
  }


  if (
    state === 'offline'
  ) {
    return (
      <OfflineScreen
        onRetry={
          checkAuthentication
        }
      />
    )
  }


  if (
    state === 'unauthenticated'
  ) {
    if (needsSetup && authView === 'first-install') {
      return (
        <FirstInstallChoice
          onCreate={() => setAuthView('create-account')}
          onRestored={() => {
            try { sessionStorage.setItem(RESTORED_KEY, '1') } catch { /* message de confirmation perdu, sans gravité */ }
            window.location.reload()
          }}
        />
      )
    }

    if (
      authView
      === 'create-account'
    ) {
      return (
        <Suspense fallback={<OpenCoachLoadingScreen />}>
          <CreateAccountPage
            onBackToLogin={() => {
              setNeedsSetup(false)
              setAuthView('login')
            }}
          />
        </Suspense>
      )
    }

    if (authView === 'request-invitation') {
      return (
        <Suspense fallback={<OpenCoachLoadingScreen />}>
          <RequestInvitationPage onBack={() => { leaveInvitationPath(); setAuthView('login') }} />
        </Suspense>
      )
    }

    const invitationToken = invitationTokenFromPath(window.location.pathname)
    if (authView === 'invitation' && invitationToken) {
      return (
        <Suspense fallback={<OpenCoachLoadingScreen />}>
          <InvitationLinkPage
            token={invitationToken}
            onBackToLogin={() => { leaveInvitationPath(); setAuthView('login') }}
            onRequestInvitation={() => { leaveInvitationPath(); setAuthView('request-invitation') }}
          />
        </Suspense>
      )
    }

    return (
      <Suspense fallback={<OpenCoachLoadingScreen />}>
        <LoginPage
          onAuthenticated={() => {
            setState(
              'authenticated',
            )
          }}
          onRequestInvitation={
            needsSetup ? undefined : () => setAuthView('request-invitation')
          }
          onCreateAccount={
            needsSetup
              ? () => {
                  setAuthView(
                    'create-account',
                  )
                }
              : undefined
          }
        />
      </Suspense>
    )
  }


  return children
}


function OfflineScreen({
  onRetry,
}: {
  onRetry: () => Promise<void>
}) {
  return (
    <main
      className="
        pwa-safe-screen
        flex
        min-h-[100dvh]
        items-center
        justify-center
        bg-[var(--oc-page)]
        px-4
       
      "
    >
      <div
        className="
          w-full
          max-w-[340px]
          rounded-[14px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          p-4 lg:p-5
          text-center
         
         
         
         
        "
      >
        <div
          className="
            mx-auto
            flex
            h-11
            w-11
            items-center
            justify-center
            rounded-[11px]
            bg-[var(--oc-surface-muted)]
            text-[var(--oc-muted)]
           
           
          "
        >
          <WifiOff
            className="h-5 w-5"
          />
        </div>

        <h1
          className="
            mt-4
            text-[17px]
            font-bold
            tracking-[-0.025em]
            text-[var(--oc-text)]
           
          "
        >
          OpenCoach indisponible
        </h1>

        <p
          className="
            mt-1.5
            text-[13px]
            leading-[17px]
            text-[var(--oc-muted)]
           
          "
        >
          Impossible de joindre OpenCoach.
          Vérifie ta connexion puis réessaie.
        </p>

        <button
          type="button"
          className="
            mt-4
            flex
            h-10
            w-full
            items-center
            justify-center
            gap-2
            rounded-full
            bg-[var(--oc-accent-solid)]
            px-4
            text-[13px]
            font-semibold
            text-white
            transition
            hover:bg-[var(--oc-accent-solid-hover)]
           
           
           enabled:active:scale-[0.96]"
          onClick={() => {
            void onRetry()
          }}
        >
          <RefreshCcw
            className="h-3.5 w-3.5"
          />

          Réessayer
        </button>
      </div>
    </main>
  )
}


function FirstInstallChoice({ onCreate, onRestored }: { onCreate: () => void; onRestored: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [passphrase, setPassphrase] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const encrypted = isEncryptedBackup(file)
  async function handleRestore() {
    if (!file || (encrypted && !passphrase)) return
    setLoading(true); setError(null)
    try { await restoreInitialBackup(file, encrypted ? passphrase : undefined); onRestored() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Restauration impossible.') }
    finally { setLoading(false) }
  }
  return (
    <main className="pwa-safe-screen flex min-h-[100dvh] items-center justify-center bg-[var(--oc-page)] px-4 py-8">
      {loading && (
        <div role="status" aria-live="polite" className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 text-sm text-[var(--oc-text-secondary)] shadow-xl">
          <RefreshCcw className="h-4 w-4 shrink-0 animate-spin text-[var(--oc-accent)]" />
          <span><strong className="block font-semibold">Restauration en cours…</strong><span className="text-[13px] text-[var(--oc-muted)]">Patiente et ne ferme pas cette page.</span></span>
        </div>
      )}
      <section className="w-full max-w-[420px] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-6">
        <img src="/opencoach-logo.png" alt="OpenCoach" className="mx-auto h-16 w-16 object-contain" />
        <h1 className="mt-3 text-center text-xl font-bold text-[var(--oc-text)]">Bienvenue sur OpenCoach</h1>
        <p className="mt-2 text-center text-sm text-[var(--oc-muted)]">Comment veux-tu démarrer ?</p>
        <button type="button" onClick={onCreate} className="mt-6 flex w-full items-center gap-3 rounded-[12px] border border-[var(--oc-accent)]/30 bg-[var(--oc-accent-soft)] p-4 text-left"><Plus className="h-5 w-5 text-[var(--oc-accent)]" /><span><strong className="block text-sm text-[var(--oc-text)]">Nouvelle installation</strong><small className="text-[13px] text-[var(--oc-muted)]">Créer un compte et commencer à zéro</small></span></button>
        <div className="mt-3 rounded-[12px] border border-[var(--oc-border)] p-4"><div className="flex items-center gap-3"><Archive className="h-5 w-5 text-[var(--oc-muted)]" /><div><strong className="block text-sm text-[var(--oc-text)]">Restaurer une sauvegarde</strong><small className="text-[13px] text-[var(--oc-muted)]">Importer un fichier ZIP OpenCoach</small></div></div>
          <p className="mt-3 text-[13px] leading-snug text-[var(--oc-text-secondary)]">
            Le fichier <span className="font-semibold">opencoach-….zip</span> d'une autre installation : comptes, données et clés reviennent tels quels,
            même s'il vient d'une version plus ancienne. Tu te connectes ensuite avec ton identifiant et ton PIN habituels.
          </p>
          <label className="mt-3 flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-[10px] border border-dashed border-[var(--oc-border)] px-3 py-2 text-[14px] text-[var(--oc-text)] hover:border-[var(--oc-accent)]">
            <Archive className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            <span className="min-w-0 truncate">{file ? file.name : 'Choisir le fichier ZIP'}</span>
            <input type="file" accept={BACKUP_FILE_ACCEPT} className="sr-only" onChange={event => { setFile(event.target.files?.[0] ?? null); setError(null) }} />
          </label>
          {encrypted && (
          <label className="mt-3 block text-[13px] font-semibold text-[var(--oc-text)]">
            Phrase secrète de la copie
            <input type="password" autoComplete="off" value={passphrase} onChange={event => setPassphrase(event.target.value)} className="mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[16px] font-normal text-[var(--oc-text)] sm:text-[14px]" />
            <span className="mt-1 block font-normal text-[var(--oc-muted)]">Ce fichier .enc vient de la copie chiffrée du NAS : entre la phrase choisie dans Administration → Sauvegardes.</span>
          </label>
          )}
          {error && <ErrorText className="mt-2">{error}</ErrorText>}
          <button type="button" disabled={!file || loading || (encrypted && !passphrase)} onClick={() => void handleRestore()} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] text-[15px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-[var(--oc-accent-solid-hover)] enabled:active:scale-[0.96] disabled:opacity-40"><Upload className="h-4 w-4" />{loading ? 'Restauration…' : 'Restaurer la sauvegarde'}</button>
        </div>
      </section>
    </main>
  )
}
