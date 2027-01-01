/**
 * Absences prévues (vacances, déplacement, travail) : le coach bâtit les
 * semaines autour, sans séance ces jours-là ou avec peu de temps.
 * Ajout et modification dans un panneau latéral.
 */

import { CalendarOff, Plus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { CANCEL, Field, INPUT, SAVE } from '../../races/formStyles'
import { deleteAbsence, fetchAbsences, saveAbsence, type Absence, type AbsenceDraft, type AbsenceKind } from './absencesApi'
import { KIND_LABELS, kindLabel, modeText, periodText, savedText } from './absenceText'
import { ErrorText } from '../../../components/ui/ErrorText'
import { useRemembered } from '../../../core/cache/remembered'

function isoToday(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function draftOf(absence: Absence | null): AbsenceDraft {
  if (!absence) {
    const today = isoToday()
    return { start_date: today, end_date: today, kind: 'travel', limited_minutes: null, note: null }
  }
  return {
    start_date: absence.start_date,
    end_date: absence.end_date,
    kind: absence.kind === 'personal' ? 'other' : absence.kind,
    limited_minutes: absence.limited_minutes,
    note: absence.note,
  }
}

export function AbsencesCard({ onChanged }: { onChanged: () => void }) {
  const [absences, setAbsences] = useRemembered<Absence[] | null>('absences', null)
  const [editing, setEditing] = useState<{ absence: Absence | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  const load = useCallback(() => {
    fetchAbsences().then(setAbsences).catch(() => setAbsences([]))
  }, [setAbsences])
  useEffect(load, [load])

  async function save(draft: AbsenceDraft) {
    setBusy(true)
    setError(null)
    try {
      const saved = await saveAbsence(draft, editing?.absence?.id)
      const message = savedText(saved)
      toast({ type: 'success', title: message.text })
      if (message.watch) toast({ type: 'warning', title: 'À retirer de ta montre', message: message.watch, duration: null })
      setEditing(null)
      load()
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible d’enregistrer l’absence.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    const absence = editing?.absence
    if (!absence) return
    setBusy(true)
    setError(null)
    try {
      await deleteAbsence(absence.id)
      toast({ type: 'success', title: 'Absence supprimée : ta semaine est refaite si elle était concernée.' })
      setEditing(null)
      load()
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de supprimer l’absence.')
    } finally {
      setBusy(false)
    }
  }

  if (absences === null) return null

  return (
    <section aria-label="Absences prévues" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-center gap-3">
        <CalendarOff className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Absences prévues</h2>
          {absences.length === 0 && (
            <p className="text-[13px] leading-5 text-[var(--oc-muted)]">Vacances, déplacement ? Préviens le coach, il organise tes semaines autour.</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => { setError(null); setEditing({ absence: null }) }}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--oc-accent-soft)] px-3.5 text-[14px] font-semibold text-[var(--oc-accent)] transition hover:brightness-95"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter
        </button>
      </div>

      {absences.length > 0 && (
        <ul className="mt-3 divide-y divide-[var(--oc-border)]">
          {absences.map(absence => (
            <li key={absence.id}>
              <button
                type="button"
                onClick={() => { setError(null); setEditing({ absence }) }}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{periodText(absence)}</span>
                  <span className="block truncate text-[13px] text-[var(--oc-text-secondary)]">
                    {kindLabel(absence.kind)} · {modeText(absence)}{absence.note ? ` · ${absence.note}` : ''}
                  </span>
                </span>
                <span className="text-[13px] font-semibold text-[var(--oc-accent)]">Modifier</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <PagePanel eyebrow="Absence" title={editing.absence ? 'Modifier l’absence' : 'Nouvelle absence'} onClose={() => setEditing(null)}>
          <AbsenceForm
            absence={editing.absence}
            busy={busy}
            error={error}
            onSave={draft => void save(draft)}
            onCancel={() => setEditing(null)}
            onDelete={editing.absence ? () => void remove() : undefined}
          />
        </PagePanel>
      )}
    </section>
  )
}

export function AbsenceForm({ absence, busy, error, onSave, onCancel, onDelete }: {
  absence: Absence | null
  busy: boolean
  error: string | null
  onSave: (draft: AbsenceDraft) => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState(() => draftOf(absence))
  const set = (change: Partial<AbsenceDraft>) => setDraft(current => ({ ...current, ...change }))
  const limited = draft.limited_minutes !== null
  const invalid = draft.end_date < draft.start_date

  function submit(event: FormEvent) {
    event.preventDefault()
    onSave({ ...draft, note: draft.note?.trim() || null })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Du">
          <input className={INPUT} type="date" required value={draft.start_date}
            onChange={event => set({ start_date: event.target.value, end_date: draft.end_date < event.target.value ? event.target.value : draft.end_date })} />
        </Field>
        <Field label="Au">
          <input className={INPUT} type="date" required min={draft.start_date} value={draft.end_date} onChange={event => set({ end_date: event.target.value })} />
        </Field>
      </div>
      <Field label="Motif">
        <select className={INPUT} value={draft.kind} onChange={event => set({ kind: event.target.value as AbsenceKind })}>
          {(Object.keys(KIND_LABELS) as AbsenceKind[]).map(kind => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-[14px] font-semibold text-[var(--oc-text)]">Pendant ces jours</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: false, label: 'Pas d’entraînement' },
            { key: true, label: 'Un peu de temps' },
          ].map(option => (
            <button
              key={String(option.key)}
              type="button"
              aria-pressed={limited === option.key}
              onClick={() => set({ limited_minutes: option.key ? (draft.limited_minutes ?? 45) : null })}
              className={`min-h-11 rounded-[12px] border px-3 text-[14px] font-semibold transition ${limited === option.key
                ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                : 'border-[var(--oc-border)] text-[var(--oc-text-secondary)]'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
      {limited && (
        <Field label="Temps par jour, au plus (minutes)">
          <input className={INPUT} type="number" inputMode="numeric" min={15} max={240} step={5} required
            value={draft.limited_minutes ?? ''}
            onChange={event => set({ limited_minutes: event.target.value ? Number(event.target.value) : 45 })} />
        </Field>
      )}
      <Field label="Note" optional>
        <input className={INPUT} maxLength={200} value={draft.note ?? ''} placeholder="Vacances à la mer…" onChange={event => set({ note: event.target.value })} />
      </Field>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        {limited
          ? 'Le coach garde des séances courtes ces jours-là, et place les plus grosses avant ou après.'
          : 'Aucune séance ces jours-là : le coach place la sortie longue et les séances clés avant ton départ ou à ton retour. Si la semaine en cours est touchée, elle est refaite à partir de demain.'}
      </p>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={SAVE} disabled={busy || invalid}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        <button type="button" className={CANCEL} onClick={onCancel}>Annuler</button>
        {onDelete && (
          <button type="button" onClick={onDelete} className="ml-auto h-11 rounded-full px-4 text-[14px] font-semibold text-[var(--oc-danger)] transition hover:bg-[var(--oc-surface-muted)]">
            Supprimer
          </button>
        )}
      </div>
    </form>
  )
}
