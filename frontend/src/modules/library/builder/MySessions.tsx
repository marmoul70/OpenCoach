/** Détail d'une séance de renfo gardée (page Renfo) : la relancer, la modifier, la programmer ou la supprimer. */

import { CalendarPlus, Pencil, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { ActionMenu } from '../../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { BuiltGuided, SchedulePanel, StrengthBuilderPanel } from './StrengthBuilder'
import { deleteMine, type SavedStrength } from './strengthBuilderApi'
import { ExercisePeekButton } from '../exercises/ExercisePeek'
import { ErrorText } from '../../../components/ui/ErrorText'

export function SavedDetail({ session, onChanged, onClose }: { session: SavedStrength, onChanged: () => void, onClose: () => void }) {
  const [guided, setGuided] = useState(false)
  const [editing, setEditing] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setBusy(true)
    try {
      await deleteMine(session.id)
      onChanged()
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Séance non supprimée.')
      setBusy(false)
      setConfirm(false)
    }
  }

  return (
    <PagePanel eyebrow="Mes séances" title={session.name} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] text-[var(--oc-text-secondary)]"><span className="font-bold tabular-nums text-[var(--oc-text)]">≈ {session.minutes} min</span> · échauffement compris</p>
          <ActionMenu
            compact
            ariaLabel="Options de la séance"
            groups={[{
              items: [
                { key: 'edit', label: 'Modifier', icon: <Pencil className="h-4 w-4" />, onSelect: () => setEditing(true) },
                { key: 'plan', label: 'Ajouter au Plan', icon: <CalendarPlus className="h-4 w-4" />, onSelect: () => setScheduling(true) },
              ],
            }, {
              items: [{ key: 'delete', label: 'Supprimer', icon: <Trash2 className="h-4 w-4" />, onSelect: () => setConfirm(true) }],
            }]}
          />
        </div>
        <ol className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
          {session.exercises.map((exercise, index) => (
            <li key={exercise.name} className="flex items-center gap-3 border-t border-[var(--oc-border)] p-3 first:border-t-0">
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{exercise.name}</span>
                <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{exercise.sets} × {exercise.reps}</span>
              </span>
              <ExercisePeekButton name={exercise.name} />
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => setGuided(true)} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white">
          <Play className="h-4 w-4" aria-hidden="true" />Lancer la séance guidée
        </button>
        {error && <ErrorText>{error}</ErrorText>}
      </div>
      {guided && <BuiltGuided title={session.name} exercises={session.exercises} warmup={session.warmup} savedId={session.id} onClose={() => setGuided(false)} />}
      {editing && <StrengthBuilderPanel initial={session} onClose={() => { setEditing(false); onChanged() }} />}
      {scheduling && <SchedulePanel title={session.name} exercises={session.exercises} onClose={() => setScheduling(false)} />}
      <ConfirmDialog open={confirm} title="Supprimer cette séance ?" confirmLabel="Supprimer" tone="danger" busy={busy} onConfirm={() => { void remove() }} onCancel={() => setConfirm(false)}>
        « {session.name} » quitte « Mes séances ». Les séances déjà faites restent dans l’historique.
      </ConfirmDialog>
    </PagePanel>
  )
}
