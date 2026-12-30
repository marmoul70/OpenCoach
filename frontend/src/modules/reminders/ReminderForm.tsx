/** Ajout ou modification d'un rappel, dans un panneau latéral. */

import { useState, type FormEvent } from 'react'

import { CANCEL, Field, INPUT, SAVE } from '../races/formStyles'
import type { Race } from '../races/types'
import { initialDraft, type ReminderPrefill } from './reminderDraft'
import type { Reminder, ReminderDraft } from './remindersApi'
import { ErrorText } from '../../components/ui/ErrorText'


export function ReminderForm({ reminder, prefill, races, busy, error, onSave, onCancel, onDelete }: {
  reminder: Reminder | null
  prefill: ReminderPrefill
  races: Race[]
  busy: boolean
  error: string | null
  onSave: (draft: ReminderDraft) => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState(() => initialDraft(reminder, prefill, new Date()))
  const set = (change: Partial<ReminderDraft>) => setDraft(current => ({ ...current, ...change }))
  // Courses à venir, plus celle déjà liée au rappel si elle est passée.
  const choices = races
    .filter(race => race.status === 'planned' || race.id === draft.race_id)
    .sort((left, right) => left.date.localeCompare(right.date))

  function submit(event: FormEvent) {
    event.preventDefault()
    onSave({ ...draft, title: draft.title.trim(), note: draft.note?.trim() || null })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Rappel">
        <input
          className={INPUT}
          value={draft.title}
          maxLength={120}
          required
          placeholder="Ouverture des inscriptions"
          onChange={event => set({ title: event.target.value })}
        />
      </Field>
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
        <Field label="Le">
          <input className={INPUT} type="date" required value={draft.remind_on} onChange={event => set({ remind_on: event.target.value })} />
        </Field>
        <Field label="À">
          <input className={INPUT} type="time" required step={300} value={draft.remind_at} onChange={event => set({ remind_at: event.target.value })} />
        </Field>
      </div>
      <Field label="Course" optional>
        <select className={INPUT} value={draft.race_id ?? ''} onChange={event => set({ race_id: event.target.value || null })}>
          <option value="">Aucune</option>
          {choices.map(race => <option key={race.id} value={race.id}>{race.name}</option>)}
        </select>
      </Field>
      <Field label="Note" optional>
        <textarea
          className={`${INPUT} h-auto min-h-[88px] py-2.5`}
          maxLength={500}
          value={draft.note ?? ''}
          placeholder="Lien du site, prix, code promo…"
          onChange={event => set({ note: event.target.value })}
        />
      </Field>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        Tu recevras une notification à ce moment-là, à un quart d’heure près.
      </p>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={SAVE} disabled={busy || !draft.title.trim()}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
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
