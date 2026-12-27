/**
 * Briques communes de la page Mes documents : carte avec son menu « Options »,
 * valeur à copier d'un toucher, fichier joint à ouvrir, envoi d'un fichier.
 */

import { Check, Copy, FileText, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { ActionMenu, type ActionMenuItem } from '../../components/ui/ActionMenu'
import { useToast } from '../../components/ui/ToastProvider'

import { CARD, fileSize } from './fileTools'


export function DocCard({ title, icon: Icon, actions, label, children }: {
  title: string
  icon: LucideIcon
  /** Actions de la carte, réunies dans un seul menu. */
  actions?: ActionMenuItem[]
  label: string
  children: ReactNode
}) {
  const shown = (actions ?? []).filter(Boolean)
  return (
    <section className={CARD} aria-label={label}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
          <Icon className="h-[18px] w-[18px] text-[var(--oc-accent)]" aria-hidden="true" /> {title}
        </h2>
        {shown.length > 0 && <ActionMenu compact ariaLabel={`Options : ${title}`} groups={[{ items: shown }]} />}
      </div>
      {children}
    </section>
  )
}

/** Valeur en grand, sélectionnable, avec « Copier ». */
export function CopyValue({ label, value, mono = true, copyLabel }: { label: string, value: string, mono?: boolean, copyLabel?: string }) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ type: 'error', title: 'Copie impossible', message: 'Appuie longuement sur la valeur pour la copier.' })
    }
  }
  return (
    <div className="mt-3 flex items-center gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
        <p
          className={`select-all break-all font-bold text-[var(--oc-text)] ${mono ? 'font-mono text-[19px] tracking-[0.04em]' : 'text-[17px]'}`}
          style={{ WebkitUserSelect: 'all' }}
        >
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={() => { void copy() }}
        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white"
        aria-label={copyLabel ?? `Copier : ${label}`}
      >
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? 'Copié' : 'Copier'}
      </button>
    </div>
  )
}

/** Ligne d'information simple (libellé, valeur). */
export function InfoLine({ label, children }: { label: string, children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--oc-border)] py-2 last:border-0">
      <span className="shrink-0 text-[13px] text-[var(--oc-muted)]">{label}</span>
      <span className="min-w-0 text-right text-[15px] font-semibold text-[var(--oc-text)]">{children}</span>
    </div>
  )
}

/** Fichier joint : une touche l'ouvre. */
export function FileLink({ href, name, size, caption }: { href: string, name: string, size: number, caption: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="mt-2 flex min-w-0 items-center gap-2.5 rounded-[12px] border border-[var(--oc-border)] p-3 transition hover:border-[var(--oc-border-strong)]">
      <FileText className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">{name}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">{caption} · {fileSize(size)} · touche pour l’ouvrir</span>
      </span>
    </a>
  )
}
