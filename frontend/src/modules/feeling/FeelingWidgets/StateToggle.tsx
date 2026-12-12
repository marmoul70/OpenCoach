/** Interrupteur d'état du jour (malade, disponible) ; les détails s'ouvrent dans le panneau. */

import { useState } from 'react'

import type { LucideIcon } from 'lucide-react'

import { useToast } from '../../../components/ui/ToastProvider'

import { ToggleSwitch } from './ToggleSwitch'
import { getErrorMessage } from './utils'

export function StateToggle({ icon: Icon, title, description, on, alert, action, onToggle, onOpen }: {
  icon: LucideIcon
  title: string
  description: string
  on: boolean
  /** L'état demande une décision : couleur d'alerte et bouton de détail. */
  alert: boolean
  action: string
  onToggle: () => Promise<void>
  onOpen: () => void
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)

  async function toggle() {
    setSaving(true)
    try {
      await onToggle()
    } catch (reason) {
      toast({ type: 'error', title, message: getErrorMessage(reason) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-label={title}
      className={`rounded-[20px] border p-5 ${alert ? 'border-amber-400/40 bg-amber-50 dark:bg-amber-400/10' : 'border-[var(--oc-border)] bg-[var(--oc-surface)]'}`}
    >
      <button type="button" disabled={saving} aria-pressed={on} onClick={() => void toggle()} className="flex w-full items-center gap-3 text-left disabled:cursor-wait">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${alert ? 'bg-amber-400/15 text-[var(--oc-warning)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-[var(--oc-text)]">{title}</span>
          <span className="block text-[13px] leading-5 text-[var(--oc-muted)]">{description}</span>
        </span>
        <ToggleSwitch on={on} tone={alert && on ? 'warning' : 'accent'} />
      </button>
      {alert && (
        <button type="button" onClick={onOpen} className="mt-2 min-h-9 text-left">
          <span className="text-[14px] font-semibold text-[var(--oc-accent)]">{action}</span>
        </button>
      )}
    </section>
  )
}
