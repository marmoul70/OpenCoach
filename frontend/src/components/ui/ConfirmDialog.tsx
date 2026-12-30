/**
 * Fenêtre de confirmation (modale) : titre, message, contenu libre
 * (champ de vérification…), bouton de validation et Annuler.
 * Échap ou un clic sur le fond ferment la fenêtre.
 */

import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ConfirmDialogProps {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  tone?: 'danger' | 'accent'
  busy?: boolean
  confirmDisabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = 'accent',
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/40 p-4 sm:items-center" onMouseDown={event => { if (event.target === event.currentTarget) onCancel() }}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="oc-confirm-title"
        className="w-full max-w-[420px] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5 shadow-xl"
      >
        <h2 id="oc-confirm-title" className="text-[17px] font-bold text-[var(--oc-text)]">{title}</h2>
        <div className="mt-2 space-y-3 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{children}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[var(--oc-border)] px-4 py-2 text-[14px] font-semibold text-[var(--oc-text)] hover:bg-[var(--oc-surface-muted)]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            className={`rounded-full px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ${
              tone === 'danger' ? 'bg-[var(--oc-danger-solid)]' : 'bg-[var(--oc-accent-solid)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
