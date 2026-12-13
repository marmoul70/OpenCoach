/**
 * Détail dans un panneau latéral : rien ne se déplie dans la page.
 *
 * `PagePanel` est un `SidePanel` posé au niveau de la page (hors des cartes,
 * des listes et des autres panneaux). `DetailRow` est la ligne à toucher qui l'ouvre.
 */

import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { SidePanel } from './SidePanel'

export function PagePanel({ open = true, eyebrow, title, onClose, children }: {
  open?: boolean
  eyebrow?: string
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return createPortal(
    <SidePanel open={open} eyebrow={eyebrow} title={title} onClose={onClose}>{children}</SidePanel>,
    document.body,
  )
}

export function DetailRow({ label, hint, eyebrow, title, className = '', children }: {
  label: string
  hint?: string
  eyebrow?: string
  title?: string
  className?: string
  /** Contenu du panneau ; la fonction reçoit de quoi le fermer. */
  children: ReactNode | ((close: () => void) => ReactNode)
}) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`flex min-h-12 w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2.5 text-left transition hover:bg-[var(--oc-surface-hover)] ${className}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-[var(--oc-text)]">{label}</span>
          {hint && <span className="block text-[13px] text-[var(--oc-muted)]">{hint}</span>}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
      </button>
      {open && (
        <PagePanel eyebrow={eyebrow} title={title ?? label} onClose={close}>
          {typeof children === 'function' ? children(close) : children}
        </PagePanel>
      )}
    </>
  )
}
