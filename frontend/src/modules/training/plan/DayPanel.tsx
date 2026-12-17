/** Un jour de la semaine en panneau : ses séances et l'ajout d'une séance. */

import { Plus } from 'lucide-react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { MobilityRow } from '../../mobility/MobilityRow'
import type { MobilityWeek } from '../../mobility/mobilityApi'
import type { PhysiologicalTestProposal } from '../../physiological-tests'
import type { TrainingWeekDay } from '../trainingWeekCalendar'

import { SessionLine } from './DayItems'
import { dayParts, daySessions, proposalFor } from './weekDays'

export function DayPanel({ day, isPast, mobility, proposals, onOpenSession, onAddSession, onClose }: {
  day: TrainingWeekDay
  isPast: boolean
  mobility: MobilityWeek | null
  proposals: PhysiologicalTestProposal[]
  onOpenSession: (sessionId: string) => void
  onAddSession: (date: string) => void
  onClose: () => void
}) {
  const sessions = daySessions(day)
  return (
    <PagePanel eyebrow="Ton programme" title={dayParts(day.date).long} onClose={onClose}>
      <div className="divide-y divide-[var(--oc-border)]">
        {sessions.map(session => (
          <div key={session.id} className="py-0.5">
            <SessionLine session={session} proposal={proposalFor(session, proposals)} isPast={isPast} onOpen={() => onOpenSession(session.id)} />
          </div>
        ))}
        {sessions.length === 0 && <p className="py-3 text-[15px] text-[var(--oc-muted)]">Jour de repos : aucune séance prévue.</p>}
        <MobilityRow week={mobility} date={day.date} variant="line" className="py-1" />
      </div>
      <button
        type="button"
        onClick={() => onAddSession(day.date)}
        className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-accent)] px-4 text-[15px] font-semibold text-[var(--oc-accent)]"
      >
        <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
        Ajouter une séance
      </button>
    </PagePanel>
  )
}
