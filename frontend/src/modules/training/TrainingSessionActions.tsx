/**
 * Actions d'une séance prévue, réunies dans un menu « Options » : la dire
 * faite ou non, la déplacer, l'inverser ou l'annuler, la changer, l'envoyer
 * à la montre, proposer un parcours.
 *
 * `card` (téléphone) : carte « Ta séance », toutes les actions dans le menu.
 * `header` (PC) : en haut de la carte de la séance, « Réalisée » visible et
 * le reste dans le menu.
 * `menu` (Plan) : le menu seul, réduit à son icône.
 */

import { CalendarDays, Check, CloudUpload, Map as MapIcon, RefreshCw, Route, Shuffle, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { ActionMenu, type ActionMenuGroup } from '../../components/ui/ActionMenu'
import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import { SessionChanger } from '../feeling/SessionChanger'
import { openRouteSuggestion } from '../navigation/navigationRoute'

import { corosAction } from './corosAction'
import { CorosWorkoutAction, type CorosWorkoutHandle } from './CorosWorkoutAction'
import { SessionSwapPanel } from './TrainingDetails/SessionSwapPanel'
import type { TrainingSession } from './types'
import { RouteChooser } from './SessionRoute/RouteChooser'


const SENT_TO_COROS = ['synced', 'pending', 'unknown', 'failed']
const ICON = 'h-[18px] w-[18px]'


export function TrainingSessionActions({ session, layout, canSuggestRoute, onRealized, onSkipped, onChanged }: {
  session: TrainingSession
  layout: 'card' | 'header' | 'menu'
  canSuggestRoute: boolean
  onRealized: () => void
  onSkipped: () => Promise<void>
  onChanged: () => Promise<void>
}) {
  const { toast } = useToast()
  const [changing, setChanging] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const [choosingRoute, setChoosingRoute] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const coros = useRef<CorosWorkoutHandle | null>(null)

  if (session.status !== 'planned' || session.type === 'rest') return null

  const watch = corosAction(session)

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

  const realized = {
    key: 'realized',
    label: 'Réalisée',
    description: 'Associer la sortie de ta montre',
    icon: <Check className={ICON} aria-hidden="true" />,
    onSelect: onRealized,
    disabled: saving,
  }
  const groups: ActionMenuGroup[] = [
    {
      label: layout === 'header' ? undefined : 'Suivi',
      items: [
        ...(layout === 'header' ? [] : [realized]),
        {
          key: 'skipped',
          label: 'Non réalisée',
          description: 'Elle comptera comme manquée',
          icon: <X className={ICON} aria-hidden="true" />,
          onSelect: () => void skipSession(),
          disabled: saving,
        },
      ],
    },
    {
      label: 'Organiser',
      items: [
        {
          key: 'change',
          label: 'Déplacer, inverser ou annuler',
          description: 'Un autre jour de la semaine',
          icon: <CalendarDays className={ICON} aria-hidden="true" />,
          onSelect: () => setChanging(true),
          disabled: saving,
        },
        {
          key: 'swap',
          label: 'Changer la séance',
          description: 'Une autre forme, jamais plus dure',
          icon: <Shuffle className={ICON} aria-hidden="true" />,
          onSelect: () => setSwapping(true),
          disabled: saving,
        },
      ],
    },
    {
      label: 'Montre et parcours',
      items: [
        ...(watch ? [{
          key: 'coros',
          label: watch.label,
          description: watch.status,
          icon: session.corosSyncStatus === 'synced' || session.corosSyncStatus === 'failed'
            ? <RefreshCw className={ICON} aria-hidden="true" />
            : <CloudUpload className={ICON} aria-hidden="true" />,
          onSelect: () => coros.current?.open(),
          disabled: watch.busy,
        }] : []),
        ...(canSuggestRoute && session.status === 'planned' ? [{
          key: 'session-route',
          label: 'Associer un parcours',
          description: 'GPX envoyé à ta montre la veille',
          icon: <Route className={ICON} aria-hidden="true" />,
          onSelect: () => setChoosingRoute(true),
        }] : []),
        ...(canSuggestRoute ? [{
          key: 'route',
          label: 'Proposer un parcours',
          description: 'Une boucle à la bonne distance',
          icon: <MapIcon className={ICON} aria-hidden="true" />,
          onSelect: () => openRouteSuggestion(session.id),
        }] : []),
      ],
    },
  ]

  const panels = (
    <>
      <CorosWorkoutAction ref={coros} session={session} hideButton />
      {error && <p role="alert" className="mt-2 text-[14px] text-[var(--oc-danger)]">{error}</p>}
      {choosingRoute && <RouteChooser sessionId={session.id} title={session.title} onClose={() => setChoosingRoute(false)} />}
      <SessionSwapPanel session={session} open={swapping} onClose={() => setSwapping(false)} onSwapped={onChanged} />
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
    </>
  )

  if (layout === 'menu') {
    return (
      <div className="rounded-[12px] bg-[var(--oc-surface-muted)]">
        <ActionMenu groups={groups} ariaLabel="Options de la séance" compact />
        {panels}
      </div>
    )
  }

  if (layout === 'header') {
    return (
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRealized}
            disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-hover)] disabled:opacity-45"
          >
            <Check className={ICON} aria-hidden="true" />
            Réalisée
          </button>
          <ActionMenu groups={groups} ariaLabel="Options de la séance" />
        </div>
        {watch && !watch.unavailable && <WatchStatus text={watch.status} />}
        {panels}
      </div>
    )
  }

  return (
    <section className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5" aria-label="Actions">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Ta séance</h2>
          {watch && !watch.unavailable && <WatchStatus text={watch.status} />}
        </div>
        <ActionMenu groups={groups} ariaLabel="Options de la séance" />
      </div>
      {panels}
    </section>
  )
}


function WatchStatus({ text }: { text: string }) {
  return (
    <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--oc-muted)]">
      <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
      {text}
    </p>
  )
}
