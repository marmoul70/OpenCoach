/** Une séance du Plan, en ligne (téléphone) ou en carte (colonnes du PC), et ses étiquettes. */

import { Check, FlaskConical, Watch } from 'lucide-react'

import { formatPhysiologicalTestProtocol, type PhysiologicalTestProposal } from '../../physiological-tests'
import type { TrainingSession } from '../types'

import { STATE_LABELS, sessionState } from './weekDays'
import { sessionMeta } from './sessionShape'
import { SessionProfile } from './SessionProfile'

const TAG = 'inline-flex max-w-full items-center gap-1 self-start rounded-full bg-[var(--oc-accent-soft)] px-2 py-px text-[13px] font-semibold text-[var(--oc-accent)]'

export function SessionTags({ session, proposal, short = false }: {
  session: TrainingSession
  proposal: PhysiologicalTestProposal | null
  short?: boolean
}) {
  return (
    <>
      {session.type === 'supplementary' && <span className={TAG}>En plus</span>}
      {proposal && (
        <span className={TAG} title={proposal.recommendation}>
          {!short && <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          {short ? 'Test proposé' : `Test proposé · ${formatPhysiologicalTestProtocol(proposal.protocol)}`}
        </span>
      )}
    </>
  )
}

function WatchMark({ session }: { session: TrainingSession }) {
  if (session.corosSyncStatus !== 'synced' || session.status !== 'planned') return null
  return <Watch className="h-3.5 w-3.5 shrink-0" role="img" aria-label="Sur ta montre" />
}

export function SessionLine({ session, proposal, isPast, onOpen }: {
  session: TrainingSession
  proposal: PhysiologicalTestProposal | null
  isPast: boolean
  onOpen: () => void
}) {
  const state = sessionState(session, isPast)
  const off = state === 'missed' || state === 'cancelled'

  return (
    <button type="button" onClick={onOpen} className="flex min-h-[56px] w-full items-center gap-3 rounded-[8px] py-1.5 text-left transition hover:bg-[var(--oc-surface-hover)]">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className={`text-[16px] font-bold leading-snug tracking-[-0.015em] ${off ? 'text-[var(--oc-muted)] line-through' : 'text-[var(--oc-text)]'}`}>{session.title}</span>
          <SessionTags session={session} proposal={proposal} />
        </span>
        <span className="flex items-center gap-1.5 text-[14px] tabular-nums text-[var(--oc-muted)]">
          {sessionMeta(session)}
          <WatchMark session={session} />
        </span>
      </span>
      {state === 'done'
        ? <DoneMark />
        : off
          ? <span className="shrink-0 text-[13px] font-semibold text-[var(--oc-muted)]">{STATE_LABELS[state]}</span>
          : session.durationMinutes > 0 && <SessionProfile session={session} height={28} className="w-[60px] shrink-0" />}
    </button>
  )
}

export function DoneMark() {
  return (
    <span role="img" aria-label="Faite" className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
      <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
    </span>
  )
}

export function SessionTile({ session, proposal, isToday, isPast, onOpen }: {
  session: TrainingSession
  proposal: PhysiologicalTestProposal | null
  isToday: boolean
  isPast: boolean
  onOpen: () => void
}) {
  const state = sessionState(session, isPast)
  const off = state === 'missed' || state === 'cancelled'

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex min-h-[158px] w-full flex-col rounded-[14px] border bg-[var(--oc-surface)] p-3 text-left transition ${isToday ? 'border-[var(--oc-accent)] shadow-[0_0_0_1px_var(--oc-accent)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}
    >
      <span className={`max-w-full break-words text-[15px] font-bold leading-tight tracking-[-0.02em] ${off ? 'text-[var(--oc-muted)] line-through' : 'text-[var(--oc-text)]'}`}>{session.title}</span>
      <span className="mb-2 mt-1 text-[13px] leading-snug tabular-nums text-[var(--oc-muted)]">{sessionMeta(session)}</span>
      <SessionTags session={session} proposal={proposal} short />
      <span className="min-h-2 flex-1" />
      {session.durationMinutes > 0 && <SessionProfile session={session} height={30} className="w-full" />}
      <span className={`mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold ${state === 'done' || (isToday && !off) ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
        {state === 'done' && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
        <WatchMark session={session} />
        {state === 'planned' && isToday ? 'Aujourd’hui' : STATE_LABELS[state]}
      </span>
    </button>
  )
}
