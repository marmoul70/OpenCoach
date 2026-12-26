/**
 * E-mail en secours : quand aucun de tes appareils ne reçoit les
 * notifications, les messages importants (séance de demain, programme de la
 * semaine, veille de course, rappels, documents, réponses de l'admin)
 * arrivent par e-mail. Caché si l'instance n'a pas de serveur d'e-mails.
 */

import { Mail } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useToast } from '../../../components/ui/ToastProvider'
import { fetchEmailFallback, saveEmailFallback, type EmailFallback } from '../../notifications/notificationPreferencesApi'

export function EmailFallbackCard() {
  const { toast } = useToast()
  const [state, setState] = useState<EmailFallback | null>(null)

  useEffect(() => {
    let active = true
    fetchEmailFallback()
      .then(result => { if (active) setState(result) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  if (!state?.mailReady) return null

  async function toggle() {
    if (!state) return
    const previous = state
    setState({ ...state, enabled: !state.enabled })
    try {
      setState(await saveEmailFallback(!previous.enabled))
    } catch (reason) {
      setState(previous)
      toast({ type: 'error', title: 'Enregistrement impossible', message: reason instanceof Error ? reason.message : '' })
    }
  }

  return (
    <section className="flex items-center gap-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3" aria-label="E-mail en secours">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
        <Mail className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-[var(--oc-text)]">E-mail en secours</p>
        <p className="mt-0.5 text-[13px] leading-[18px] text-[var(--oc-muted)]">
          Si aucun de tes appareils ne reçoit les notifications, les messages importants arrivent par e-mail : séance de demain,
          programme de la semaine, veille de course, rappels, documents, réponses de l’admin.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={state.enabled}
        aria-label="E-mail en secours"
        onClick={() => void toggle()}
        className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oc-accent)]/20 ${state.enabled ? 'border-[var(--oc-accent)]/30 bg-[var(--oc-accent)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface-muted)]'}`}
      >
        <span className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow transition-transform duration-200 ${state.enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'}`} />
      </button>
    </section>
  )
}
