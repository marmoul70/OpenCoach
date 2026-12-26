/** « Mes séances » : les séances de renfo gardées, à relancer, modifier ou programmer. */

import { CalendarPlus, ChevronRight, Pencil, Play, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { ActionMenu } from '../../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { BuiltGuided, SchedulePanel, StrengthBuilderPanel } from './StrengthBuilder'
import { MINE_CHANGED_EVENT, deleteMine, fetchMine, type SavedStrength, type StrengthHistoryItem } from './strengthBuilderApi'
import { ExercisePeekButton } from '../exercises/ExercisePeek'

function shortDay(day: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }).format(new Date(`${day}T12:00:00`))
}

export function MySessionsCard() {
  const [sessions, setSessions] = useState<SavedStrength[] | null>(null)
  const [history, setHistory] = useState<StrengthHistoryItem[]>([])
  const [open, setOpen] = useState(false)

  const load = useCallback(() => {
    fetchMine()
      .then(result => { setSessions(result.sessions); setHistory(result.history) })
      .catch(() => setSessions([]))
  }, [])

  useEffect(() => {
    load()
    window.addEventListener(MINE_CHANGED_EVENT, load)
    return () => window.removeEventListener(MINE_CHANGED_EVENT, load)
  }, [load])

  if (!sessions || (sessions.length === 0 && history.length === 0)) return null
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3 text-left transition hover:border-[var(--oc-border-strong)]"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-[var(--oc-text)]">Mes séances</span>
          <span className="block text-[13px] text-[var(--oc-muted)]">
            {sessions.length} {sessions.length > 1 ? 'gardées' : 'gardée'}{history[0] ? ` · dernière faite le ${shortDay(history[0].done_on)}` : ''}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
      </button>
      {open && <MySessionsPanel sessions={sessions} history={history} onChanged={load} onClose={() => setOpen(false)} />}
    </>
  )
}

function MySessionsPanel({ sessions, history, onChanged, onClose }: {
  sessions: SavedStrength[]
  history: StrengthHistoryItem[]
  onChanged: () => void
  onClose: () => void
}) {
  const [opened, setOpened] = useState<string | null>(null)
  const current = sessions.find(item => item.id === opened)
  return (
    <PagePanel eyebrow="Renforcement" title="Mes séances" onClose={onClose}>
      <div className="space-y-5">
        {sessions.length === 0
          ? <p className="text-[14px] text-[var(--oc-muted)]">Aucune séance gardée : crée-en une, puis touche « Garder ».</p>
          : (
            <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
              {sessions.map(session => (
                <li key={session.id} className="border-t border-[var(--oc-border)] first:border-t-0">
                  <button type="button" onClick={() => setOpened(session.id)} className="flex w-full items-center gap-3 p-3 text-left transition hover:opacity-80">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{session.name}</span>
                      <span className="block text-[13px] text-[var(--oc-muted)]">
                        ≈ {session.minutes} min · {session.exercises.length} exercices{session.last_done_on ? ` · faite le ${shortDay(session.last_done_on)}` : ''}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            )}
        {history.length > 0 && (
          <section aria-label="Séances faites">
            <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide text-[var(--oc-muted)]">Faites dernièrement</h3>
            <ul className="space-y-1">
              {history.slice(0, 8).map((item, index) => (
                <li key={`${item.done_on}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-[14px]">
                  <span className="truncate text-[var(--oc-text-secondary)]">{item.title}</span>
                  <span className="tabular-nums text-[var(--oc-muted)]">{shortDay(item.done_on)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] leading-snug text-[var(--oc-muted)]">Le coach s’en sert pour varier tes prochaines séances. Hors charge et hors programme.</p>
          </section>
        )}
      </div>
      {current && <SavedDetail session={current} onChanged={onChanged} onClose={() => setOpened(null)} />}
    </PagePanel>
  )
}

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
        <button type="button" onClick={() => setGuided(true)} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--oc-accent)] px-4 text-[15px] font-bold text-white">
          <Play className="h-4 w-4" aria-hidden="true" />Lancer la séance guidée
        </button>
        {error && <p role="alert" className="text-[14px] font-semibold text-[var(--oc-danger)]">{error}</p>}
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
