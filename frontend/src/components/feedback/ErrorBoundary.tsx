/**
 * Dernier filet : une erreur d'affichage laissait un écran vide. Elle est
 * notée dans le journal et l'athlète peut recharger l'application.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react'

import { describeError, reportProblem } from '../../core/problems/reporter'


export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    const { message, stack } = describeError(error)
    reportProblem(message, `${stack}\n${info.componentStack ?? ''}`)
  }

  render() {
    if (!this.state.failed) return this.props.children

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
            className="mt-5 rounded-full bg-[var(--oc-accent)] px-5 py-2.5 text-[15px] font-semibold text-white"
          >
            Recharger
          </button>
        </div>
      </main>
    )
  }
}
