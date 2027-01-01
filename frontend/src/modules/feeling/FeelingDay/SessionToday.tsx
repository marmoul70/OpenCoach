/** « Ta séance du jour » : ce que le coach en fait, la garder ou la changer. */

import { Footprints, Moon } from 'lucide-react'

import { checkInCoachNote, type DailyCheckInState, type PlannedSession, type TodaySession } from '../../../core/checkin'

import { sessionsToDo } from './sessionsToDo'

function listed(sessions: readonly PlannedSession[]): string {
  return sessions.map(session => `${session.title} · ${session.duration_minutes} min`).join(' · ')
}

export function SessionToday({ state, today, onKeep, onChange }: {
  state: DailyCheckInState | null
  today: readonly TodaySession[]
  onKeep: () => void
  onChange: () => void
}) {
  const sessions = sessionsToDo(state, today)
  const done = today.filter(session => session.done)
  const awaiting = state?.adaptation?.awaiting_athlete_decision ?? false
  const title = sessions.length > 0
    ? listed(sessions)
    : done.length > 0 ? `Faite : ${listed(done)}` : 'Pas de séance prévue'
  const note = sessions.length > 0
    ? state ? checkInCoachNote(state) : 'Note ton ressenti juste au-dessus : le coach en tient compte pour cette séance.'
    : done.length > 0
      ? 'Bravo. Récupère bien maintenant : de l’eau, un vrai repas et une bonne nuit.'
      : 'Profite du repos : une marche ou de la mobilité suffisent.'
  return (
    <section aria-label="Séance du jour" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          {sessions.length > 0 || done.length > 0 ? <Footprints className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-muted)]">Ta séance du jour</p>
          <p className="break-words text-[17px] font-bold leading-snug tracking-[-0.02em] text-[var(--oc-text)]">{title}</p>
        </div>
      </div>
      <p className={`mt-3 rounded-[12px] px-3 py-2.5 text-[14px] font-semibold ${awaiting ? 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]' : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}>
        {note}
      </p>
      {/* Changer la séance passe par le panneau du ressenti : il faut l'avoir noté. */}
      {state && sessions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {awaiting && (
            <button type="button" onClick={onKeep} className="h-10 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)]">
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
