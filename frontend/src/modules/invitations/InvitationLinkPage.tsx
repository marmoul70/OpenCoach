/**
 * Lien d'invitation `/invitation/<jeton>` : lit l'invitation, puis ouvre la
 * création de compte avec l'adresse invitée. Lien périmé : on le dit et on
 * propose d'en redemander un.
 */

import { CircleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'

import { OpenCoachLoadingScreen } from '../../components/feedback/OpenCoachLoadingScreen'
import { CreateAccountPage } from '../auth/CreateAccountPage'
import { fetchInvitation, type InvitationPreview } from './invitationApi'


type LinkState = { kind: 'loading' } | { kind: 'invalid' } | { kind: 'error' } | { kind: 'ok', invitation: InvitationPreview }


export function InvitationLinkPage({ token, onBackToLogin, onRequestInvitation }: {
  token: string
  onBackToLogin: () => void
  onRequestInvitation: () => void
}) {
  const [state, setState] = useState<LinkState>({ kind: 'loading' })

  useEffect(() => {
    let active = true
    fetchInvitation(token)
      .then(invitation => { if (active) setState(invitation ? { kind: 'ok', invitation } : { kind: 'invalid' }) })
      .catch(() => { if (active) setState({ kind: 'error' }) })
    return () => { active = false }
  }, [token])

  if (state.kind === 'loading') return <OpenCoachLoadingScreen />

  if (state.kind === 'ok') {
    return (
      <CreateAccountPage
        onBackToLogin={onBackToLogin}
        invitation={{
          token,
          email: state.invitation.email,
          firstName: state.invitation.first_name,
          lastName: state.invitation.last_name,
        }}
      />
    )
  }

  return (
    <main className="pwa-safe-screen flex min-h-[100dvh] items-center justify-center bg-[var(--oc-page)] px-4 py-8">
      <section className="w-full max-w-[430px] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <CircleAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-3 text-[18px] font-semibold text-[var(--oc-text)]">
          {state.kind === 'invalid' ? 'Cette invitation n’est plus valable' : 'Invitation illisible pour le moment'}
        </h1>
        <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">
          {state.kind === 'invalid'
            ? 'Le lien a déjà servi, a été retiré ou date de plus de 7 jours. Demande une nouvelle invitation.'
            : 'Vérifie ta connexion puis rouvre le lien.'}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onRequestInvitation}
            className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] px-5 text-[13px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] enabled:active:scale-[0.96]"
          >
            Demander une invitation
          </button>
          <button type="button" onClick={onBackToLogin} className="oc-tap text-[13px] font-semibold text-[var(--oc-accent)]">
            J’ai déjà un compte
          </button>
        </div>
      </section>
    </main>
  )
}
