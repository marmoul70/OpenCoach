/** Bouton « Envoyer une notification de test » (tous les appareils du compte). */

import { useState } from 'react'
import { BellRing } from 'lucide-react'

import { useToast } from '../../../components/ui/ToastProvider'
import { sendTestNotification } from '../../pwa/pushApi'

export function TestNotificationButton() {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function handleClick() {
    setBusy(true)
    try {
      const message = await sendTestNotification()
      toast({ type: 'info', title: 'Notification de test', message })
    } catch (reason) {
      toast({ type: 'error', title: 'Test impossible', message: reason instanceof Error ? reason.message : '' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--oc-border)] px-4 py-3">
      <p className="text-[13px] text-[var(--oc-muted)]">Vérifie la réception, le son et le badge.</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleClick()}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-surface-hover)] disabled:opacity-50"
      >
        <BellRing className="h-4 w-4" aria-hidden="true" />
        {busy ? 'Envoi…' : 'Envoyer une notification de test'}
      </button>
    </div>
  )
}
