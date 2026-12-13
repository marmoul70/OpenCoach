/**
 * « Changer la séance » : le coach propose d'autres formes de la même
 * séance, puis des séances voisines de même exigence ou plus douces.
 */

import { Shuffle } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import {
  fetchSessionSwapOptions,
  swapTrainingSession,
  type SessionSwapOption,
} from '../../../core/training/swapApi'
import type { TrainingSession } from '../types'

export function SessionSwapButton({
  session,
  onSwapped,
}: {
  session: TrainingSession
  onSwapped: () => Promise<void>
}) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<SessionSwapOption[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)

  async function show() {
    setOpen(true)
    setError(null)
    setOptions(null)
    try {
      setOptions(await fetchSessionSwapOptions(session.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de proposer d’autres séances.')
    }
  }

  async function choose(option: SessionSwapOption) {
    setSaving(option.key)
    setError(null)
    try {
      await swapTrainingSession(session.id, option.key)
      await onSwapped()
      setOpen(false)
      toast({ type: 'success', title: 'Séance changée', message: option.title })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de changer la séance.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="mt-2.5">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => { void show() }}
        className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-1.5 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:bg-[var(--oc-surface-hover)]"
      >
        <Shuffle className="h-3.5 w-3.5" />
        Changer la séance
      </button>

      {open && (
        <PagePanel eyebrow={session.title} title="Changer la séance" onClose={() => setOpen(false)}>
        <div className="space-y-2" aria-label="Autres séances possibles">
          {['synced', 'pending', 'unknown'].includes(session.corosSyncStatus ?? '') && (
            <p className="text-[13px] text-[var(--oc-muted)]">
              Déjà envoyée à COROS : pense à la renvoyer après le changement.
            </p>
          )}
          {error && <p className="text-[13px] text-[var(--oc-danger)]">{error}</p>}
          {!options && !error && <p className="text-[13px] text-[var(--oc-muted)]">Le coach cherche…</p>}
          {options && options.length === 0 && (
            <p className="text-[13px] text-[var(--oc-muted)]">Pas d’autre séance adaptée pour ce jour-là.</p>
          )}
          {options?.map(option => (
            <button
              key={option.key}
              type="button"
              disabled={saving !== null}
              onClick={() => { void choose(option) }}
              className="block w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2.5 text-left transition hover:border-[var(--oc-accent)] disabled:opacity-50"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-[var(--oc-text)]">{option.title}</span>
                <span className="shrink-0 rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-medium text-[var(--oc-accent)]">
                  {option.kind === 'variant' ? 'Autre forme' : 'Autre séance'}
                </span>
              </span>
              <span className="mt-1 block whitespace-pre-line text-[13px] leading-[1.45] text-[var(--oc-muted)]">
                {option.durationMinutes} min · {option.summary}
              </span>
              {saving === option.key && <span className="mt-1 block text-[13px] text-[var(--oc-accent)]">Changement…</span>}
            </button>
          ))}
        </div>
        </PagePanel>
      )}
    </div>
  )
}
