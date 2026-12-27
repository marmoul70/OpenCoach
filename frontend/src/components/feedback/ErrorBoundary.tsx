/**
 * Dernier filet : une erreur d'affichage laissait un écran vide. Elle est
 * notée dans le journal et l'athlète peut recharger l'application.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react'

import { describeError, isOutdatedPage, reportProblem } from '../../core/problems/reporter'

const RELOADED_AT = 'opencoach.outdated-page-reload'
/** Un second échec si proche n'est plus une simple mise à jour : on l'affiche. */
const RELOAD_PAUSE_MS = 60_000


function canReload(): boolean {
  try {
    return navigator.onLine
      && Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) > RELOAD_PAUSE_MS
  } catch {
    return false
  }
}


interface Props {
  children: ReactNode
  reload?: () => void
}


export class ErrorBoundary extends Component<Props, { failed: boolean, updating: boolean }> {
  state = { failed: false, updating: false }

  static getDerivedStateFromError(error: unknown) {
    return {
      failed: true,
      updating: isOutdatedPage(describeError(error).message) && canReload(),
    }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    const { message, stack } = describeError(error)
    if (this.state.updating) {
      // Nouvelle version en ligne : la même page se rouvre, à jour.
      sessionStorage.setItem(RELOADED_AT, String(Date.now()))
      const reload = this.props.reload ?? (() => window.location.reload())
      reload()
      return
    }
    reportProblem(message, `${stack}\n${info.componentStack ?? ''}`)
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.state.updating) return null

    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--oc-page)] p-6">
        <div role="alert" className="max-w-[420px] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-6 text-center">
          <h1 className="text-[20px] font-bold text-[var(--oc-text)]">Cette page n’a pas pu s’afficher</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--oc-muted)]">
            Tes données ne sont pas touchées. Recharge l’application pour continuer.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-full bg-[var(--oc-accent-solid)] px-5 py-2.5 text-[15px] font-semibold text-white"
          >
            Recharger
          </button>
        </div>
      </main>
    )
  }
}
