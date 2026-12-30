/**
 * Carte d'une action proposée par CoachIA. Rien ne change tant que
 * l'athlète n'a pas touché « Appliquer » ; l'action passe alors par les
 * routes habituelles (séances, parcours, ressenti, rappels), qui revérifient les règles d'OpenCoach.
 */

import { BellRing, Bookmark, CalendarClock, Check, Route, Smile, X } from 'lucide-react'
import { useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { notifyTrainingSessionUpdated } from '../../core/events'
import { applyProposal, isReminderProposal, setProposalState, type Proposal } from './coachIaApi'
import { ErrorText } from '../../components/ui/ErrorText'


const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

function shortDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return `${DAYS[date.getDay()]} ${day} ${MONTHS[month - 1]}`
}

const DONE: Partial<Record<Proposal['kind'], string>> = {
  checkin: 'Ressenti noté',
  route: 'Parcours associé',
  unroute: 'Parcours retiré',
  reminder_new: 'Rappel créé',
  reminder_edit: 'Rappel modifié',
  reminder_delete: 'Rappel supprimé',
  memory: 'C’est retenu',
}

function KindIcon({ kind }: { kind: Proposal['kind'] }) {
  const Icon = kind === 'memory' ? Bookmark
    : kind === 'checkin' ? Smile
    : kind === 'route' || kind === 'unroute' ? Route
      : kind.startsWith('reminder_') ? BellRing : CalendarClock
  return <Icon className="h-4 w-4" aria-hidden="true" />
}

export function ProposalCard({ proposal, messageId, onState }: {
  proposal: Proposal
  messageId: string | null
  onState: (state: 'applied' | 'declined') => void
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState<null | 'apply' | 'decline'>(null)
  const [error, setError] = useState<string | null>(null)

  async function remember(state: 'applied' | 'declined') {
    onState(state)
    // Choix noté pour la suite de la conversation ; l'action, elle, est déjà faite ou non.
    if (messageId) await setProposalState(messageId, proposal.id, state).catch(() => undefined)
  }

  async function apply() {
    setBusy('apply')
    setError(null)
    try {
      const watchNote = await applyProposal(proposal)
      const reminder = isReminderProposal(proposal)
      if (proposal.kind !== 'checkin' && proposal.kind !== 'memory' && !reminder) notifyTrainingSessionUpdated()
      await remember('applied')
      const done = proposal.kind === 'memory' ? 'CoachIA s’en souviendra. Tes notes sont dans Réglages → CoachIA.'
        : proposal.kind === 'checkin' ? 'Il compte pour le conseil du jour.'
        : proposal.kind === 'reminder_delete' ? 'Il ne partira pas.'
          : reminder ? 'Retrouve-le dans Mes rappels.'
          : `« ${proposal.session_title} » : c’est fait.`
      toast({ type: 'success', title: DONE[proposal.kind] ?? 'Plan modifié', message: watchNote ?? done })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ce changement n’est plus possible.')
    } finally {
      setBusy(null)
    }
  }

  async function decline() {
    setBusy('decline')
    await remember('declined')
    setBusy(null)
  }

  return (
    <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <KindIcon kind={proposal.kind} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-[var(--oc-muted)]">
            {proposal.session_date ? `${proposal.session_title} · ${shortDay(proposal.session_date)}`
              : proposal.kind === 'memory' ? 'Mémoire de CoachIA'
                : isReminderProposal(proposal) ? 'Mes rappels' : 'Ressenti du jour'}
          </p>
          <p className="text-[15px] font-semibold leading-5 text-[var(--oc-text)]">{proposal.label}</p>
          {proposal.warnings.map(warning => (
            <p key={warning} className="mt-1 text-[13px] leading-5 text-[var(--oc-warning)]">{warning}</p>
          ))}
        </div>
      </div>
      {proposal.state === 'applied' && (
        <p className="mt-2 flex items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-accent)]">
          <Check className="h-4 w-4" aria-hidden="true" /> {proposal.kind === 'memory' ? 'Retenue' : 'Appliquée'}
        </p>
      )}
      {proposal.state === 'declined' && (
        <p className="mt-2 flex items-center gap-1.5 text-[14px] text-[var(--oc-muted)]">
          <X className="h-4 w-4" aria-hidden="true" /> Pas retenue
        </p>
      )}
      {proposal.state === null && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" disabled={busy !== null} onClick={() => void apply()} className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-50">
            {busy === 'apply' ? 'En cours…' : proposal.kind === 'memory' ? 'Retenir' : 'Appliquer'}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => void decline()} className="min-h-11 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50">
            Non merci
          </button>
        </div>
      )}
      {error && <ErrorText className="mt-2">{error}</ErrorText>}
    </div>
  )
}
