import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import './index.css'
import {
  ToastProvider,
} from './components/ui/ToastProvider'
import App from './App.tsx'
import { ErrorBoundary } from './components/feedback/ErrorBoundary'
import { registerProblemReporter } from './core/problems/reporter'
import {
  VersionWatcher,
  registerServiceWorker,
  installAppGestures,
  registerViewportGuard,
} from './modules/pwa'
import { AuthGate } from './modules/auth'
import { sendPendingCheckIn } from './core/checkin'
import { installRateLimitNotice } from './core/api/rateLimitNotice'
import { installRememberedReset } from './core/cache/remembered'
import { LegalPage } from './modules/legal/LegalPage'
import { legalPageFromPath } from './modules/legal/legalRoute'
import { TermsGate } from './modules/legal/TermsGate'
installRateLimitNotice()
installRememberedReset()
registerProblemReporter()
registerServiceWorker()
registerViewportGuard()
installAppGestures()
// Ressenti noté sans réseau : envoyé au démarrage et dès le retour du réseau.
void sendPendingCheckIn()
window.addEventListener('online', () => { void sendPendingCheckIn() })


type InitialTheme =
  | 'light'
  | 'dark'
  | 'system'


function applyInitialTheme() {
  const savedTheme =
    localStorage.getItem(
      'opencoach-theme',
    ) as InitialTheme | null

  let resolvedTheme:
    'light'
    | 'dark'

  if (
    savedTheme === 'light'
    || savedTheme === 'dark'
  ) {
    resolvedTheme =
      savedTheme
  } else {
    resolvedTheme =
      window.matchMedia(
        '(prefers-color-scheme: dark)',
      ).matches
        ? 'dark'
        : 'light'
  }

  document.documentElement.setAttribute(
    'data-theme',
    resolvedTheme,
  )
}


/*
 * Le thème doit être appliqué AVANT le rendu React.
 *
 * AuthGate peut afficher LoginPage, le splash ou
 * l'écran hors ligne sans rendre App.tsx.
 */
applyInitialTheme()

// Confidentialité et conditions : lisibles sans compte, hors de l'application.
const legalPage = legalPageFromPath(window.location.pathname)


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <VersionWatcher />
      <ErrorBoundary>
        {legalPage ? <LegalPage kind={legalPage} /> : (
          <AuthGate>
            <TermsGate>
              <App />
            </TermsGate>
          </AuthGate>
        )}
      </ErrorBoundary>
    </ToastProvider>
  </StrictMode>,
)
