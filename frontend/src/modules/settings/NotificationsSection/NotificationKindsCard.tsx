/**
 * Interrupteurs par type de notification, valables pour tout le compte :
 * un type coupé n'arrive plus sur aucun appareil ni dans le centre.
 */

import { useEffect, useState } from 'react'

import { useToast } from '../../../components/ui/ToastProvider'
import {
  fetchNotificationKinds,
  saveNotificationKind,
  type NotificationKindPreference,
} from '../../notifications/notificationPreferencesApi'
import { LoadingLines } from '../../../components/feedback/Skeletons'

export function NotificationKindsCard() {
  const { toast } = useToast()
  const [kinds, setKinds] = useState<NotificationKindPreference[] | null>(null)

  useEffect(() => {
    let active = true
    fetchNotificationKinds()
      .then(result => { if (active) setKinds(result) })
      .catch(() => { if (active) setKinds([]) })
    return () => { active = false }
  }, [])

  async function toggle(key: string, enabled: boolean) {
    const previous = kinds
    setKinds(current => current?.map(kind => kind.key === key ? { ...kind, enabled } : kind) ?? null)
    try {
      setKinds(await saveNotificationKind(key, enabled))
    } catch (reason) {
      setKinds(previous)
      toast({ type: 'error', title: 'Enregistrement impossible', message: reason instanceof Error ? reason.message : '' })
    }
  }

  return (
    <section className="overflow-hidden rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)]" aria-label="Notifications à recevoir">
      <div className="border-b border-[var(--oc-border)] px-4 py-3">
        <p className="text-[13px] font-bold text-[var(--oc-muted-soft)]">Notifications à recevoir</p>
        <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">Pour tous tes appareils et le centre de notifications.</p>
      </div>
      {kinds === null ? (
        <LoadingLines className="px-4 py-4" />
      ) : kinds.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-[var(--oc-muted)]">Préférences indisponibles pour le moment.</p>
      ) : (
        <ul className="divide-y divide-[var(--oc-border)]">
          {kinds.map(kind => (
            <li key={kind.key} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-text)]">
                  {kind.label}
                  {kind.admin_only && (
                    <span className="rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] text-[var(--oc-accent)]">Admin</span>
                  )}
                </p>
                <p className="mt-0.5 text-[13px] leading-[18px] text-[var(--oc-muted)]">{kind.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={kind.enabled}
                aria-label={kind.label}
                onClick={() => void toggle(kind.key, !kind.enabled)}
                className={`relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oc-accent)]/20 ${kind.enabled ? 'border-[var(--oc-accent)]/30 bg-[var(--oc-accent)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface-muted)]'}`}
              >
                <span className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow transition-transform duration-200 ${kind.enabled ? 'translate-x-[22px]' : 'translate-x-[3px]'}`} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
