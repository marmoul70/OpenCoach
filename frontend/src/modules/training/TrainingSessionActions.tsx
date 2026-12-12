/**
 * Actions d'une séance prévue : la dire faite ou non, la déplacer,
 * l'inverser ou l'annuler, l'envoyer à la montre.
 */

import { CalendarDays, Check, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import { SessionChanger } from '../feeling/SessionChanger'

import { CorosWorkoutAction } from './CorosWorkoutAction'
import type { TrainingSession } from './types'


const SENT_TO_COROS = ['synced', 'pending', 'unknown', 'failed']


export function TrainingSessionActions({ session, onRealized, onSkipped, onChanged }: {
  session: TrainingSession
  onRealized: () => void
  onSkipped: () => Promise<void>
  onChanged: () => Promise<void>
}) {
  const { toast } = useToast()
  const [changing, setChanging] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (session.status !== 'planned' || session.type === 'rest') return null

  async function skipSession() {
    const question = SENT_TO_COROS.includes(session.corosSyncStatus ?? '')
      ? 'Marquer cette séance comme non réalisée ? Elle restera dans le calendrier COROS : retire-la dans l’application COROS si besoin.'
      : 'Marquer cette séance comme non réalisée ?'
    if (!window.confirm(question)) return

    setSaving(true)
    setError(null)
    try {
      await onSkipped()
      toast({
        type: 'success',
        title: 'Séance non réalisée',
        message: 'OpenCoach en tiendra compte dans le suivi de la semaine.',
      })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de modifier la séance.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        <ActionButton icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />} label="Réalisée" onClick={onRealized} disabled={saving} />
        <ActionButton icon={<X className="h-3.5 w-3.5" aria-hidden="true" />} label="Non réalisée" onClick={() => void skipSession()} disabled={saving} />
        <ActionButton
          icon={<CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />}
          label="Déplacer, inverser ou annuler"
          onClick={() => setChanging(true)}
          disabled={saving}
          className="col-span-2"
        />
      </div>

      <CorosWorkoutAction session={session} />

      {error && <p role="alert" className="mt-3 text-[14px] text-[var(--oc-danger)]">{error}</p>}

      {createPortal(
        <SidePanel open={changing} eyebrow="Ta séance" title="Déplacer, inverser ou annuler" onClose={() => setChanging(false)}>
          {changing && (
            <SessionChanger
              mode="plan"
              session={{ id: session.id, title: session.title, duration_minutes: session.durationMinutes }}
              onChanged={async () => {
                setChanging(false)
                await onChanged()
              }}
            />
          )}
        </SidePanel>,
        document.body,
      )}
    </div>
  )
}


function ActionButton({ icon, label, onClick, disabled, className = '' }: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)] disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {icon}
      {label}
    </button>
  )
}
