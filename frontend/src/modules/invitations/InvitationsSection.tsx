/**
 * Administration → Invitations : demandes reçues depuis la page de connexion,
 * bouton « Envoyer une invitation » (lien à usage unique, 7 jours) et
 * invitations déjà envoyées. Le détail s'ouvre dans un panneau latéral.
 */

import { Copy, MailPlus, Send, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import {
  declineRequest,
  fetchAdminInvitations,
  revokeInvitation,
  sendInvitation,
  type AdminInvitations,
  type InvitationCreated,
  type InvitationRequestRow,
  type InvitationRow,
} from './invitationApi'
import {
  fullName,
  invitationNote,
  pendingRequests,
  readableMoment,
  requestsSummary,
  STATE_LABELS,
} from './invitationText'
import { ErrorText } from '../../components/ui/ErrorText'
import { SkeletonBlocks, SkeletonCard, SkeletonList } from '../../components/feedback/Skeletons'


const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[16px] text-[var(--oc-text)] sm:text-[14px]'
const LABEL = 'block text-[13px] font-medium text-[var(--oc-muted)]'
const CARD = 'rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)]'
const ROW = 'flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[var(--oc-surface-muted)]'


type Panel =
  | { kind: 'new', email?: string, firstName?: string, lastName?: string }
  | { kind: 'request', row: InvitationRequestRow }
  | { kind: 'invitation', row: InvitationRow }
  | { kind: 'created', result: InvitationCreated }
  | null


export function InvitationsSection() {
  const [data, setData] = useState<AdminInvitations | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const load = useCallback(() => {
    fetchAdminInvitations()
      .then(result => { setData(result); setError(null) })
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Invitations illisibles.'))
  }, [])

  useEffect(() => { load() }, [load])

  async function run(action: () => Promise<InvitationCreated | void>, done?: string) {
    setBusy(true)
    try {
      const result = await action()
      if (result) setPanel({ kind: 'created', result })
      else setPanel(null)
      if (done) toast.toast({ type: 'success', title: done })
      load()
    } catch (reason) {
      toast.toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Action impossible.' })
    } finally {
      setBusy(false)
    }
  }

  if (error) return <p className="text-[14px] text-[var(--oc-text-secondary)]">{error}</p>
  if (!data) return <SkeletonBlocks label="Chargement des invitations"><SkeletonCard lines={2} /><SkeletonList rows={3} /></SkeletonBlocks>

  const pending = pendingRequests(data.requests)
  const handled = data.requests.filter(row => row.status !== 'pending')

  return (
    <div className="space-y-4">
      <section className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-4`}>
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Inscriptions sur invitation</h2>
          <p className="mt-0.5 text-[13px] text-[var(--oc-text-secondary)]">
            {requestsSummary(pending.length)} Une invitation est un lien à usage unique, valable 7 jours, lié à une adresse e-mail.
          </p>
        </div>
        <button type="button" className={PRIMARY} onClick={() => setPanel({ kind: 'new' })}>
          <MailPlus className="h-4 w-4" aria-hidden="true" />
          Envoyer une invitation
        </button>
      </section>

      <section className={CARD} aria-label="Demandes en attente">
        <h3 className="border-b border-[var(--oc-border)] px-4 py-3 text-[13px] font-semibold text-[var(--oc-text)]">Demandes en attente</h3>
        {pending.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-[var(--oc-muted)]">Les demandes faites depuis la page de connexion arrivent ici, avec une notification.</p>
        ) : (
          <ul className="divide-y divide-[var(--oc-border)]">
            {pending.map(row => (
              <li key={row.id}>
                <button type="button" className={ROW} onClick={() => setPanel({ kind: 'request', row })}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
                    <span className="truncate text-[14px] font-semibold text-[var(--oc-text)]">{fullName(row)}</span>
                    <span className="truncate text-[13px] text-[var(--oc-muted)]">{row.email} · {readableMoment(row.created_at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={CARD} aria-label="Invitations envoyées">
        <h3 className="border-b border-[var(--oc-border)] px-4 py-3 text-[13px] font-semibold text-[var(--oc-text)]">Invitations envoyées</h3>
        {data.invitations.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-[var(--oc-muted)]">Aucune invitation pour l’instant.</p>
        ) : (
          <ul className="divide-y divide-[var(--oc-border)]">
            {data.invitations.map(row => (
              <li key={row.id}>
                <button type="button" className={ROW} onClick={() => setPanel({ kind: 'invitation', row })}>
                  <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
                    <span className="truncate text-[14px] font-semibold text-[var(--oc-text)]">{fullName(row)}</span>
                    <span className="truncate text-[13px] text-[var(--oc-muted)]">{invitationNote(row)}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold ${row.state === 'pending' || row.state === 'used' ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}>
                    {STATE_LABELS[row.state]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {handled.length > 0 && (
        <p className="px-1 text-[13px] text-[var(--oc-muted)]">
          {handled.length} demande{handled.length > 1 ? 's' : ''} déjà traitée{handled.length > 1 ? 's' : ''} (invitée{handled.length > 1 ? 's' : ''} ou refusée{handled.length > 1 ? 's' : ''}).
        </p>
      )}

      {panel?.kind === 'new' && (
        <PagePanel eyebrow="Invitations" title="Envoyer une invitation" onClose={() => setPanel(null)}>
          <NewInvitationForm
            initial={panel}
            busy={busy}
            onSubmit={input => run(() => sendInvitation(input))}
          />
        </PagePanel>
      )}

      {panel?.kind === 'request' && (
        <PagePanel eyebrow="Demande d’invitation" title={fullName(panel.row)} onClose={() => setPanel(null)}>
          <dl className="space-y-3 text-[14px]">
            <div><dt className={LABEL}>Adresse e-mail</dt><dd className="mt-0.5 break-all text-[var(--oc-text)]">{panel.row.email}</dd></div>
            <div><dt className={LABEL}>Reçue le</dt><dd className="mt-0.5 text-[var(--oc-text)]">{readableMoment(panel.row.created_at)}</dd></div>
            {panel.row.message && (
              <div><dt className={LABEL}>Son message</dt><dd className="mt-0.5 whitespace-pre-line text-[var(--oc-text)]">{panel.row.message}</dd></div>
            )}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className={PRIMARY} disabled={busy} onClick={() => run(() => sendInvitation({ request_id: panel.row.id }))}>
              <Send className="h-4 w-4" aria-hidden="true" />
              Envoyer l’invitation
            </button>
            <button type="button" className={SECONDARY} disabled={busy} onClick={() => run(() => declineRequest(panel.row.id), 'Demande refusée.')}>
              Refuser
            </button>
          </div>
          <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Refuser ne prévient pas la personne : sa demande est simplement rangée.</p>
        </PagePanel>
      )}

      {panel?.kind === 'invitation' && (
        <PagePanel eyebrow="Invitation" title={fullName(panel.row)} onClose={() => setPanel(null)}>
          <dl className="space-y-3 text-[14px]">
            <div><dt className={LABEL}>Adresse e-mail</dt><dd className="mt-0.5 break-all text-[var(--oc-text)]">{panel.row.email}</dd></div>
            <div><dt className={LABEL}>État</dt><dd className="mt-0.5 text-[var(--oc-text)]">{STATE_LABELS[panel.row.state]} · {invitationNote(panel.row)}</dd></div>
            <div><dt className={LABEL}>Envoyée le</dt><dd className="mt-0.5 text-[var(--oc-text)]">{readableMoment(panel.row.created_at)}</dd></div>
          </dl>
          {panel.row.state !== 'used' && (
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                className={PRIMARY}
                disabled={busy}
                onClick={() => run(() => sendInvitation({ email: panel.row.email, first_name: panel.row.first_name, last_name: panel.row.last_name }))}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Renvoyer un nouveau lien
              </button>
              {panel.row.state === 'pending' && (
                <button type="button" className={SECONDARY} disabled={busy} onClick={() => run(() => revokeInvitation(panel.row.id), 'Invitation retirée.')}>
                  Retirer l’invitation
                </button>
              )}
            </div>
          )}
          <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Le lien n’est pas gardé par le serveur : pour le redonner, renvoie un nouveau lien (l’ancien ne marche plus).</p>
        </PagePanel>
      )}

      {panel?.kind === 'created' && (
        <PagePanel eyebrow="Invitation envoyée" title={fullName(panel.result.invitation)} onClose={() => setPanel(null)}>
          <CreatedView result={panel.result} />
        </PagePanel>
      )}
    </div>
  )
}


function NewInvitationForm({ initial, busy, onSubmit }: {
  initial: { email?: string, firstName?: string, lastName?: string }
  busy: boolean
  onSubmit: (input: { email: string, first_name: string, last_name: string }) => void
}) {
  const [email, setEmail] = useState(initial.email ?? '')
  const [firstName, setFirstName] = useState(initial.firstName ?? '')
  const [lastName, setLastName] = useState(initial.lastName ?? '')
  const [error, setError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Adresse e-mail invalide.')
      return
    }
    setError(null)
    onSubmit({ email: email.trim(), first_name: firstName.trim(), last_name: lastName.trim() })
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <label className={LABEL}>
        Adresse e-mail
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="off" maxLength={255} className={FIELD} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Prénom (facultatif)
          <input value={firstName} onChange={event => setFirstName(event.target.value)} autoComplete="off" maxLength={100} className={FIELD} />
        </label>
        <label className={LABEL}>
          Nom (facultatif)
          <input value={lastName} onChange={event => setLastName(event.target.value)} autoComplete="off" maxLength={100} className={FIELD} />
        </label>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      <button type="submit" className={PRIMARY} disabled={busy}>
        <Send className="h-4 w-4" aria-hidden="true" />
        {busy ? 'Envoi…' : 'Envoyer l’invitation'}
      </button>
      <p className="text-[13px] text-[var(--oc-muted)]">
        La personne reçoit un e-mail avec un lien à usage unique, valable 7 jours. Le compte ne peut être créé qu’avec cette adresse.
      </p>
    </form>
  )
}


function CreatedView({ result }: { result: InvitationCreated }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.link)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-[14px] text-[var(--oc-text)]">
        {result.mail_sent
          ? `E-mail en route vers ${result.invitation.email} (tu es prévenu s’il ne part pas). Tu peux aussi lui donner le lien toi-même.`
          : (result.mail_error ?? 'L’e-mail n’est pas parti : copie le lien et envoie-le toi-même.')}
      </p>
      <p className="break-all rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] px-3 py-2 font-mono text-[13px] text-[var(--oc-text)] select-all">
        {result.link}
      </p>
      <button type="button" className={SECONDARY} onClick={copy}>
        <Copy className="h-4 w-4" aria-hidden="true" />
        {copied ? 'Lien copié' : 'Copier le lien'}
      </button>
      <p className="text-[13px] text-[var(--oc-muted)]">Ce lien ne sera plus affiché ensuite. Valable 7 jours, une seule fois.</p>
    </div>
  )
}
