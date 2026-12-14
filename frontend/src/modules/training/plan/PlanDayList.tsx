/**
 * Les jours de la semaine dans l'onglet Plan : la date à gauche, les
 * séances en cartes à droite (titre, durée, zone, profil d'intensité,
 * état), et un bouton pour ajouter une séance au jour.
 */

import {
  Check,
  FlaskConical,
  Plus,
  Watch,
  X,
} from 'lucide-react'

import {
  formatPhysiologicalTestProtocol,
} from '../../physiological-tests'

import {
  MobilityRow,
} from '../../mobility/MobilityRow'

import {
  useMobility,
} from '../../mobility/useMobility'

import type {
  PhysiologicalTestProposal,
} from '../../physiological-tests'

import {
  ZoneBar,
} from '../../today/parts'

import {
  sessionZone,
} from '../../today/zones'

import {
  formatTrainingIntensity,
} from '../intensity'

import {
  IntervalsSyncStatus,
} from '../IntervalsSyncStatus'

import type {
  MobilityWeek,
} from '../../mobility/mobilityApi'

import type {
  TrainingWeekDay,
} from '../trainingWeekCalendar'

import type {
  TrainingSession,
} from '../types'

import {
  formatMinutes,
} from './weekLoad'


interface PlanDayListProps {
  days: TrainingWeekDay[]
  physiologicalTestProposals: PhysiologicalTestProposal[]
  onOpenSession: (sessionId: string) => void
  onAddSession: (date: string) => void
}


export function PlanDayList({
  days,
  physiologicalTestProposals,
  onOpenSession,
  onAddSession,
}: PlanDayListProps) {
  const mobility = useMobility(days[0]?.date, sessionsVersion(days))

  return (
    <section aria-label="Planning de la semaine" className="space-y-3">
      {days.map((day) => (
        <PlanDay
          key={day.date}
          day={day}
          mobility={mobility}
          physiologicalTestProposals={physiologicalTestProposals}
          onOpenSession={onOpenSession}
          onAddSession={() => onAddSession(day.date)}
        />
      ))}
    </section>
  )
}


/** Les propositions de souplesse dépendent des séances de chaque jour. */
function sessionsVersion(days: TrainingWeekDay[]): string {
  return days
    .flatMap(day => day.sessions.map(session => `${session.id}:${day.date}:${session.type}:${session.status}`))
    .join('|')
}


function PlanDay({
  day,
  mobility,
  physiologicalTestProposals,
  onOpenSession,
  onAddSession,
}: {
  day: TrainingWeekDay
  mobility: MobilityWeek | null
  physiologicalTestProposals: PhysiologicalTestProposal[]
  onOpenSession: (sessionId: string) => void
  onAddSession: () => void
}) {
  const date = new Date(`${day.date}T12:00:00`)
  const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace('.', '')
  const restSession = day.sessions.find((session) => session.type === 'rest')
  const sessions = day.sessions.filter((session) => session.type !== 'rest')

  return (
    <article
      id={`plan-day-${day.date}`}
      aria-label={`${day.label} ${date.getDate()}`}
      className="flex scroll-mt-24 gap-3 sm:gap-4"
    >
      <div className="flex w-12 shrink-0 flex-col items-center pt-3 sm:w-14">
        <span className={`text-[13px] font-semibold ${day.isToday ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
          {weekday.charAt(0).toUpperCase() + weekday.slice(1)}
        </span>
        <span
          className={[
            'mt-0.5 flex h-10 w-10 items-center justify-center rounded-full text-[19px] font-extrabold tabular-nums',
            day.isToday ? 'bg-[var(--oc-accent)] text-white' : 'text-[var(--oc-text)]',
          ].join(' ')}
        >
          {date.getDate()}
        </span>
        <button
          type="button"
          onClick={onAddSession}
          aria-label={`Ajouter une séance le ${day.label.toLowerCase()} ${date.getDate()}`}
          title="Ajouter une séance"
          className="mt-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--oc-muted)] transition hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-accent)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {sessions.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            proposal={physiologicalTestProposals.find((item) => item.target_session_id === session.id) ?? null}
            onOpen={() => onOpenSession(session.id)}
          />
        ))}

        {sessions.length === 0 && (
          <button
            type="button"
            disabled={!restSession}
            onClick={() => restSession && onOpenSession(restSession.id)}
            className="flex min-h-[64px] w-full items-center justify-between rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-4 text-left enabled:hover:bg-[var(--oc-surface)]"
          >
            <span>
              <span className="block text-[15px] font-semibold text-[var(--oc-text-secondary)]">Repos</span>
              <span className="block text-[13px] text-[var(--oc-muted)]">
                {restSession ? 'Récupération recommandée' : 'Aucune séance prévue'}
              </span>
            </span>
          </button>
        )}

        <MobilityRow week={mobility} date={day.date} />
      </div>
    </article>
  )
}


function StatusChip({
  status,
}: {
  status: TrainingSession['status']
}) {
  if (status === 'completed') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--oc-success-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-success)]">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Faite
      </span>
    )
  }

  if (status === 'skipped') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--oc-surface-muted)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-muted)]">
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        Manquée
      </span>
    )
  }

  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--oc-surface-muted)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-text-secondary)] ring-1 ring-[var(--oc-border)]">
      À faire
    </span>
  )
}


function SessionCard({
  session,
  proposal,
  onOpen,
}: {
  session: TrainingSession
  proposal: PhysiologicalTestProposal | null
  onOpen: () => void
}) {
  const skipped = session.status === 'skipped'
  const meta = [
    session.durationMinutes ? formatMinutes(session.durationMinutes) : null,
    session.distanceKm !== undefined
      ? `${session.distanceKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`
      : null,
    session.elevationGainM ? `D+ ${Math.round(session.elevationGainM)} m` : null,
    `Z${sessionZone(session)}`,
    session.intensity ? formatTrainingIntensity(session.intensity) : null,
  ].filter(Boolean)

  return (
    <button
      type="button"
      onClick={onOpen}
      className={[
        'block w-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-border-strong)]',
        skipped ? 'opacity-70' : '',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className={`min-w-0 text-[16px] font-bold leading-snug tracking-[-0.015em] text-[var(--oc-text)] ${skipped ? 'line-through decoration-[var(--oc-muted)]' : ''}`}>
          {session.title}
        </h3>
        <StatusChip status={session.status} />
      </div>

      <p className="mt-1 text-[14px] tabular-nums text-[var(--oc-muted)]">
        {meta.join(' · ')}
      </p>

      {session.durationMinutes > 0 && (
        <div className="mt-3">
          <ZoneBar session={session} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 empty:hidden">
        {session.corosSyncStatus === 'synced' && (
          <span
            title="Séance synchronisée avec COROS"
            aria-label="Synchronisée avec COROS"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--oc-info-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-info)]"
          >
            <Watch className="h-3.5 w-3.5" aria-hidden="true" />
            COROS
          </span>
        )}
        {session.type === 'supplementary' && (
          <span className="inline-flex items-center rounded-full bg-[var(--oc-surface-muted)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-muted)] ring-1 ring-[var(--oc-border)]">
            Supplémentaire
          </span>
        )}
        {proposal && (
          <span
            title={proposal.recommendation}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Test proposé · {formatPhysiologicalTestProtocol(proposal.protocol)}
          </span>
        )}
        <IntervalsSyncStatus session={session} compact />
      </div>
    </button>
  )
}
