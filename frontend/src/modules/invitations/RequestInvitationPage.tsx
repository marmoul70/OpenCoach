/**
 * Page publique « Demander une invitation », ouverte depuis la page de connexion.
 * La demande prévient les administrateurs, qui envoient ensuite le lien.
 */

import { ArrowLeft, AtSign, MailCheck, MessageSquare, Send, User } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'

import { requestInvitation } from './invitationApi'


const INPUT = 'w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2.5 text-[16px] text-[var(--oc-text)] outline-none focus:border-[var(--oc-accent)] sm:text-[14px]'


function Field({ icon: Icon, label, children }: { icon: typeof User, label: string, children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-[var(--oc-muted)]">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
      {children}
    </label>
  )
}


export function RequestInvitationPage({ onBack }: { onBack: () => void }) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!firstName.trim() || !lastName.trim()) {
      setError('Prénom et nom obligatoires.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Adresse e-mail invalide.')
      return
    }
    setLoading(true)
    requestInvitation({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
      message: message.trim(),
      website,
    })
      .then(() => setSent(true))
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Demande impossible pour le moment.'))
      .finally(() => setLoading(false))
  }

  return (
    <main className="pwa-safe-screen relative flex min-h-[100dvh] items-center justify-center bg-[var(--oc-page)] px-4 py-8">
      <div className="w-full max-w-[430px]">
        <button
          type="button"
          onClick={onBack}
          className="oc-tap mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--oc-muted)] hover:text-[var(--oc-text-secondary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Retour à la connexion
        </button>

        <div className="mb-4 text-center">
          <img src="/opencoach-logo.png" alt="OpenCoach" className="mx-auto h-[72px] w-[72px] object-contain" />
          <h1 className="mt-2 text-[22px] font-bold tracking-[-0.04em] text-[var(--oc-text)]">Demander une invitation</h1>
          <p className="mt-1 text-[13px] text-[var(--oc-muted)]">
            Les comptes OpenCoach se créent sur invitation. Laisse tes coordonnées : un administrateur t’enverra un lien par e-mail.
          </p>
        </div>

        {sent ? (
          <section className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
              <MailCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-[16px] font-semibold text-[var(--oc-text)]">Demande envoyée</h2>
            <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">
              Merci ! Si ta demande est acceptée, tu recevras un lien pour créer ton compte à l’adresse indiquée. Il reste valable 7 jours.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] px-5 text-[13px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] enabled:active:scale-[0.96]"
            >
              Retour à la connexion
            </button>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 shadow-sm" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field icon={User} label="Prénom">
                <input value={firstName} onChange={event => setFirstName(event.target.value)} autoComplete="given-name" maxLength={100} className={INPUT} />
              </Field>
              <Field icon={User} label="Nom">
                <input value={lastName} onChange={event => setLastName(event.target.value)} autoComplete="family-name" maxLength={100} className={INPUT} />
              </Field>
            </div>
            <Field icon={AtSign} label="Adresse e-mail">
              <input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" maxLength={255} placeholder="prenom.nom@email.fr" className={INPUT} />
            </Field>
            <Field icon={MessageSquare} label="Un mot pour l’administrateur (facultatif)">
              <textarea
                value={message}
                onChange={event => setMessage(event.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Ton club, ta prochaine course, qui t’a parlé d’OpenCoach…"
                className={`${INPUT} resize-none`}
              />
            </Field>
            {/* Piège à robots : invisible pour les personnes. */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={event => setWebsite(event.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute -left-[9999px] h-px w-px opacity-0"
            />
            {error && (
              <p role="alert" className="rounded-[9px] border border-amber-500/15 bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] text-[13px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-60 enabled:active:scale-[0.96]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Envoi…' : 'Envoyer ma demande'}
            </button>
            <p className="text-center text-[13px] text-[var(--oc-muted)]">
              Ton adresse ne sert qu’à t’envoyer l’invitation.
            </p>
          </form>
        )}
      </div>
    </main>
  )
}
