/**
 * Fenêtre de « Valider la séance et le parcours » : chaque étape (échauffement, montre,
 * parcours, GPX dans COROS) passe d'en cours à faite (coche verte), plus tard ou en échec.
 * Le serveur fait tout d'un coup ; les résultats s'affichent l'un après l'autre.
 */

import { AlertCircle, Check, Clock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { keepFocusInside } from '../../../components/ui/panelFocus'
import { statusLabel, validationTitle, type ValidationStep } from './validationSteps'

const REVEAL_MS = 220

interface ValidationDialogProps {
  /** Étapes annoncées tant que le serveur n'a pas répondu. */
  planned: ValidationStep[]
  /** Réponse du serveur, null tant qu'il travaille. */
  result: ValidationStep[] | null
  /** Erreur avant toute étape (rien n'a été fait). */
  failure: string | null
  onOpenSession: () => void
  onClose: () => void
}

export function ValidationDialog({ planned, result, failure, onOpenSession, onClose }: ValidationDialogProps) {
  const [revealed, setRevealed] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)
  const actionRef = useRef<HTMLButtonElement>(null)
  const working = result === null && failure === null

  // Les résultats arrivent d'un coup : on les montre un par un (tout de suite si moins d'animations).
  useEffect(() => {
    if (!result) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setRevealed(result.length)
      return
    }
    let count = 0
    const timer = window.setInterval(() => {
      count += 1
      setRevealed(count)
      if (count >= result.length) window.clearInterval(timer)
    }, REVEAL_MS)
    return () => window.clearInterval(timer)
  }, [result])

  const finished = failure !== null || (result !== null && revealed >= result.length)
  const steps: ValidationStep[] = result
    ? result.map((step, index) => (index < revealed ? step : pendingStep(step, planned)))
    : planned

  // Focus dans la fenêtre à l'ouverture, rendu au bouton qui l'a ouverte à la fermeture.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus()
    return () => { if (opener?.isConnected) opener.focus() }
  }, [])
  useEffect(() => { if (finished) actionRef.current?.focus() }, [finished])
  // La fenêtre passe avant le panneau du dessous : Échap et Tab ne lui parviennent plus
  // (sinon Échap fermait le panneau pendant l'enregistrement et Tab y ramenait le focus).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (!working) onClose()
      }
      if (event.key === 'Tab') {
        event.stopPropagation()
        keepFocusInside(event, dialogRef.current)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [working, onClose])

  const title = failure ? 'Rien n’a été validé' : validationTitle(steps)
  const routeDone = result?.some(step => step.key === 'route' && step.status === 'ok') ?? false

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="oc-validation-title"
        aria-busy={!finished}
        className="w-full max-w-[420px] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5 shadow-xl outline-none"
      >
        <h2 id="oc-validation-title" className="text-[16px] font-bold text-[var(--oc-text)]">{title}</h2>
        {failure ? (
          <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{failure}</p>
        ) : (
          <ol className="mt-4 space-y-3" aria-live="polite">
            {steps.map(step => (
              <li key={step.key} className="flex items-start gap-3">
                <StepIcon status={step.status} />
                <span className="min-w-0 pt-[3px] text-[14px] leading-[1.45] text-[var(--oc-text)]">
                  {step.text}
                  <span className="sr-only"> : {statusLabel(step.status)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {finished && (
            <button type="button" onClick={onClose} className="min-h-11 rounded-full px-4 text-[14px] font-semibold text-[var(--oc-text-secondary)]">
              Fermer
            </button>
          )}
          {finished && routeDone && (
            <button ref={actionRef} type="button" onClick={onOpenSession} className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white">
              Voir ma séance
            </button>
          )}
          {!finished && <p className="min-h-11 text-[13px] leading-[44px] text-[var(--oc-muted)]">Ne ferme pas l’application…</p>}
          {finished && !routeDone && (
            <button ref={actionRef} type="button" onClick={onClose} className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white">
              Compris
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Étape pas encore révélée : libellé annoncé au départ, jamais le résultat. */
function pendingStep(step: ValidationStep, planned: ValidationStep[]): ValidationStep {
  const announced = planned.find(item => item.key === step.key)
  return { ...step, status: 'pending', text: announced?.text ?? PENDING_TEXT[step.key] ?? step.text }
}

const PENDING_TEXT: Record<string, string> = {
  watch: 'Séance sur ta montre',
  gpx: 'Parcours dans COROS',
}

function StepIcon({ status }: { status: ValidationStep['status'] }) {
  const base = 'grid h-6 w-6 shrink-0 place-items-center rounded-full'
  if (status === 'pending') {
    return (
      <span className={`${base} border-2 border-[var(--oc-border)] border-t-[var(--oc-accent)] motion-safe:animate-spin`} aria-hidden="true" />
    )
  }
  if (status === 'ok') {
    return (
      <span className={`${base} oc-step-pop bg-[var(--oc-check)] text-[var(--oc-surface)]`} aria-hidden="true">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
    )
  }
  if (status === 'skipped') {
    return (
      <span className={`${base} oc-step-pop bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]`} aria-hidden="true">
        <Clock className="h-4 w-4" strokeWidth={2.25} />
      </span>
    )
  }
  return (
    <span className={`${base} oc-step-pop bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]`} aria-hidden="true">
      <AlertCircle className="h-4 w-4" strokeWidth={2.5} />
    </span>
  )
}
