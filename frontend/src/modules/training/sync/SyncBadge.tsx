/**
 * Badge de synchro d'une séance : un seul repère (synchronisée ou pas) au lieu d'une ligne
 * par service ; il ouvre un panneau qui dit où la séance est envoyée, et à quelle heure.
 */

import { CloudAlert, CloudCheck, CloudOff, CloudUpload, Watch, CalendarDays } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import type { TrainingSession } from '../types'
import { stateLabel, syncDestinations, syncSummary, syncTime, type SyncSummary } from './syncState'

const LOOK: Record<SyncSummary['state'], { icon: typeof CloudCheck, tone: string }> = {
  synced: { icon: CloudCheck, tone: 'text-[var(--oc-accent)]' },
  partial: { icon: CloudCheck, tone: 'text-[var(--oc-muted)]' },
  pending: { icon: CloudUpload, tone: 'text-[var(--oc-muted)]' },
  problem: { icon: CloudAlert, tone: 'text-[var(--oc-warning)]' },
  none: { icon: CloudOff, tone: 'text-[var(--oc-muted)]' },
}

/** Petite icône seule, pour une ligne déjà touchable (Plan). */
export function SyncMark({ session }: { session: TrainingSession }) {
  const destinations = syncDestinations(session)
  if (!destinations.length) return null
  const summary = syncSummary(destinations)
  const { icon: Icon, tone } = LOOK[summary.state]
  return <Icon className={`h-3.5 w-3.5 shrink-0 ${tone}`} role="img" aria-label={summary.label} />
}

export function SyncBadge({ session }: { session: TrainingSession }) {
  const [open, setOpen] = useState(false)
  const destinations = syncDestinations(session)
  if (!destinations.length) return null
  const summary = syncSummary(destinations)
  const { icon: Icon, tone } = LOOK[summary.state]

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Synchro : ${summary.label}. Voir le détail`}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[13px] font-semibold text-[var(--oc-text-secondary)] transition hover:border-[var(--oc-border-strong)]"
      >
        <Icon className={`h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
        {summary.label}
      </button>
      <PagePanel open={open} eyebrow={session.title} title="Synchronisation" onClose={() => setOpen(false)}>
        <ul className="space-y-3">
          {destinations.map(destination => {
            const time = syncTime(destination.at)
            const DestIcon = destination.key === 'coros' ? Watch : CalendarDays
            const ok = destination.state === 'synced'
            return (
              <li key={destination.key} className="flex items-start gap-3 rounded-[14px] border border-[var(--oc-border)] p-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                  <DestIcon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-[var(--oc-text)]">{destination.name}</p>
                  <p className="text-[13px] text-[var(--oc-muted)]">{destination.place}</p>
                  <p className={`mt-1.5 text-[14px] font-semibold ${ok ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text-secondary)]'}`}>
                    {stateLabel(destination.state)}
                  </p>
                  {time && (
                    <p className="text-[13px] text-[var(--oc-text-secondary)]">
                      {ok ? 'Envoyée' : 'Dernier envoi réussi'} {time}
                    </p>
                  )}
                  {destination.error && <p className="mt-1 break-words text-[13px] text-[var(--oc-text-secondary)]">{destination.error}</p>}
                </div>
              </li>
            )
          })}
        </ul>
        <p className="mt-4 text-[13px] leading-5 text-[var(--oc-muted)]">
          La séance est envoyée à ta montre la veille au soir, avec le rappel. Pour l’envoyer ou la mettre à jour tout de suite : menu « Options » de la séance.
          {destinations.some(destination => destination.key === 'intervals') && ' Intervals.icu est mis à jour tout seul quand la séance change.'}
        </p>
      </PagePanel>
    </>
  )
}
