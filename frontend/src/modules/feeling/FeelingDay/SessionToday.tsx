/** « Ta séance du jour » : ce que le coach en fait, la garder ou la changer. */

import { Footprints, Moon } from 'lucide-react'

import { checkInCoachNote, type DailyCheckInState } from '../../../core/checkin'

export function SessionToday({ state, onKeep, onChange }: {
  state: DailyCheckInState | null
  onKeep: () => void
  onChange: () => void
}) {
  const sessions = state?.planned_sessions ?? []
  const awaiting = state?.adaptation?.awaiting_athlete_decision ?? false
  const title = sessions.length === 0
    ? 'Pas de séance prévue'
    : sessions.map(session => `${session.title} · ${session.duration_minutes} min`).join(' · ')
  const note = sessions.length === 0
    ? 'Profite du repos : une marche ou de la mobilité suffisent.'
    : checkInCoachNote(state)
  return (
    <section aria-label="Séance du jour" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          {sessions.length > 0 ? <Footprints className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-muted)]">Ta séance du jour</p>
          <p className="break-words text-[17px] font-bold leading-snug tracking-[-0.02em] text-[var(--oc-text)]">{title}</p>
        </div>
      </div>
      <p className={`mt-3 rounded-[12px] px-3 py-2.5 text-[14px] font-semibold ${awaiting ? 'bg-amber-400/15 text-[var(--oc-warning)]' : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}>
        {note}
      </p>
      {sessions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {awaiting && (
            <button type="button" onClick={onKeep} className="h-10 rounded-full bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]">
              La garder
            </button>
          )}
          <button type="button" onClick={onChange} className="h-10 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] font-semibold text-[var(--oc-text)] hover:border-[var(--oc-accent)]">
            Inverser ou annuler
          </button>
        </div>
      )}
    </section>
  )
}
