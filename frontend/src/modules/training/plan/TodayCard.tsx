/** La séance du jour en grand dans le Plan : profil, repères, « Voir la séance » et options. */

import { Check, Moon } from 'lucide-react'

import { CardWatermark } from '../../../components/ui/CardWatermark'
import { updateTrainingSessionStatus } from '../../../core/training/api'
import { MobilityRow } from '../../mobility/MobilityRow'
import type { MobilityWeek } from '../../mobility/mobilityApi'
import type { PhysiologicalTestProposal } from '../../physiological-tests'
import { TrainingSessionActions } from '../TrainingSessionActions'
import type { TrainingWeekDay } from '../trainingWeekCalendar'

import { SessionLine, SessionTags } from './DayItems'
import { dayParts, daySessions, mainSession, proposalFor, sessionState, STATE_LABELS } from './weekDays'
import { profileLabels, sessionMeta, workSummary } from './sessionShape'
import { SessionProfile } from './SessionProfile'
import { formatMinutes } from './weekLoad'
import { SyncBadge } from '../sync/SyncBadge'

const OUTDOOR_RUNS = new Set(['Run', 'TrailRun', 'Trail', 'Course extérieure'])
const FRAME = 'oc-watermarked rounded-[14px] border border-[var(--oc-accent)] bg-[var(--oc-surface)] p-[18px] shadow-[0_0_0_1px_var(--oc-accent)]'

export function TodayCard({ day, upcoming, mobility, proposals, emptyWeek = false, onOpenSession, onAddSession, onChanged }: {
  day: TrainingWeekDay
  /** Aucune séance de la semaine : un programme absent, pas un jour de repos. */
  emptyWeek?: boolean
  upcoming: TrainingWeekDay[]
  mobility: MobilityWeek | null
  proposals: PhysiologicalTestProposal[]
  onOpenSession: (sessionId: string) => void
  onAddSession: (date: string) => void
  onChanged: () => Promise<void>
}) {
  const sessions = daySessions(day)
  const main = mainSession(sessions)

  if (!main) {
    const next = upcoming.find(item => daySessions(item).some(session => session.status === 'planned'))
    const nextSession = next ? mainSession(daySessions(next)) : null
    return (
      <section aria-label="Aujourd’hui" className={FRAME}>
        <p className="text-[14px] font-bold text-[var(--oc-accent)]">Aujourd’hui</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]">
            <Moon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-[var(--oc-text)]">{emptyWeek ? 'Rien de prévu' : 'Jour de repos'}</h2>
            <p className="text-[14px] text-[var(--oc-muted)]">
              {emptyWeek ? 'Aucune séance cette semaine pour l’instant.' : next && nextSession ? `Prochaine séance : ${nextSession.title}, ${dayParts(next.date).long.split(' ')[0].toLowerCase()}.` : 'Récupère : c’est aussi là que tu progresses.'}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => onAddSession(day.date)} className="oc-tap mt-3 text-[14px] font-semibold text-[var(--oc-accent)]">
          Ajouter une séance
        </button>
        <MobilityRow week={mobility} date={day.date} variant="line" className="mt-1" />
      </section>
    )
  }

  const state = sessionState(main, false)
  const work = workSummary(main)
  const labels = profileLabels(main)
  const others = sessions.filter(session => session.id !== main.id)

  return (
    <section aria-label="Aujourd’hui" className={FRAME}>
      <CardWatermark variant="waves" rhythm="steady" />
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-bold text-[var(--oc-accent)]">Aujourd’hui</p>
        {state !== 'planned' && (
          <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${state === 'done' ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
            {state === 'done' && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
            {STATE_LABELS[state]}
          </span>
        )}
        {state === 'planned' && <SyncBadge session={main} />}
      </div>

      <h2 className={`mt-1 text-[24px] font-extrabold leading-tight tracking-[-0.03em] ${state === 'cancelled' ? 'text-[var(--oc-muted)] line-through' : 'text-[var(--oc-text)]'}`}>{main.title}</h2>
      <p className="mt-0.5 text-[15px] tabular-nums text-[var(--oc-muted)]">
        {work ? `${formatMinutes(main.durationMinutes)} · ${work}` : sessionMeta(main)}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-2 empty:hidden">
        <SessionTags session={main} proposal={proposalFor(main, proposals)} />
      </div>

      {main.durationMinutes > 0 && <SessionProfile session={main} height={64} className="mt-3.5 w-full" />}
      {labels.length > 0 && (
        <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-[13px] tabular-nums text-[var(--oc-muted)]">
          {labels.map(label => <span key={label}>{label}</span>)}
        </p>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenSession(main.id)}
          className="min-h-[46px] flex-1 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-bold text-white transition hover:bg-[var(--oc-accent-solid-hover)]"
        >
          {state === 'done' ? 'Voir le débrief' : 'Voir la séance'}
        </button>
        <TrainingSessionActions
          session={main}
          layout="menu"
          canSuggestRoute={OUTDOOR_RUNS.has(main.sportType ?? '')}
          onRealized={() => onOpenSession(main.id)}
          onSkipped={async () => {
            await updateTrainingSessionStatus(main.id, 'skipped')
            await onChanged()
          }}
          onChanged={onChanged}
        />
      </div>

      {others.length > 0 && (
        <div className="mt-3 border-t border-[var(--oc-border)] pt-1.5">
          {others.map(session => (
            <SessionLine key={session.id} session={session} proposal={proposalFor(session, proposals)} isPast={false} onOpen={() => onOpenSession(session.id)} />
          ))}
        </div>
      )}
      <MobilityRow week={mobility} date={day.date} variant="line" className="mt-2 border-t border-[var(--oc-border)] pt-1.5" />
    </section>
  )
}
