/**
 * Écran d'acceptation : tant que le compte n'a pas accepté la version en cours des
 * conditions et de la confidentialité (consentement explicite aux données de santé),
 * l'application attend derrière cet écran. Une seule fois par version.
 * Hors ligne ou serveur muet : on laisse passer, pour ne jamais bloquer l'athlète.
 */

import { ShieldCheck } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { Logo } from '../../components/brand/Logo'
import { useToast } from '../../components/ui/ToastProvider'
import { acceptTerms, fetchTerms, type TermsState } from './legalApi'
import { LEGAL_PATHS } from './legalRoute'

export const CONSENT_TEXT = 'J’accepte les conditions d’utilisation et que mes données de santé (fréquence cardiaque, sommeil, ressenti, douleurs…) servent à mon entraînement. Je sais que ce serveur est personnel et sans garantie : j’y mets mes données en connaissance de cause, le responsable s’engage à ne pas les utiliser.'

export function ConsentLinks() {
  return (
    <>
      <a className="font-semibold text-[var(--oc-accent)] underline-offset-2 hover:underline" href={LEGAL_PATHS.terms} target="_blank" rel="noreferrer">Conditions d’utilisation</a>
      {' · '}
      <a className="font-semibold text-[var(--oc-accent)] underline-offset-2 hover:underline" href={LEGAL_PATHS.privacy} target="_blank" rel="noreferrer">Confidentialité</a>
    </>
  )
}

export function TermsGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TermsState | null | 'pass'>(null)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    let alive = true
    fetchTerms()
      .then(value => { if (alive) setState(value.accepted ? 'pass' : value) })
      .catch(() => { if (alive) setState('pass') })
    return () => { alive = false }
  }, [])

  if (state === 'pass') return children
  if (state === null) return null

  const accept = async () => {
    setBusy(true)
    try {
      await acceptTerms(state.version)
      setState('pass')
    } catch (reason) {
      toast({ type: 'error', title: 'Acceptation impossible', message: reason instanceof Error ? reason.message : undefined })
      setBusy(false)
    }
  }

  const changed = state.accepted_version !== null
  return (
    <main className="pwa-safe-screen flex min-h-[100dvh] items-center justify-center bg-[var(--oc-page)] px-4 py-6">
      <section aria-label="Conditions d’utilisation" className="w-full max-w-[460px] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5 lg:p-6">
        <Logo className="h-10 w-10" />
        <h1 className="mt-4 text-[22px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">
          {changed ? 'Les conditions ont changé' : 'Avant de continuer'}
        </h1>
        <ul className="mt-3 space-y-2 text-[15px] leading-[1.5] text-[var(--oc-text)]">
          {[
            'Tes données restent sur ce serveur : ni publicité, ni revente, ni pistage. Le responsable s’engage à ne pas les utiliser.',
            'C’est un serveur personnel, sans garantie : garde une copie de ce qui compte (bouton « Télécharger » du profil).',
            'Le coach applique des règles fixes : ce n’est pas un avis médical.',
            'Tu peux tout télécharger ou tout effacer à tout moment, depuis ton profil.',
          ].map(line => (
            <li key={line} className="flex gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />{line}</li>
          ))}
        </ul>
        <p className="mt-3 text-[14px] text-[var(--oc-muted)]">À lire : <ConsentLinks /></p>
        <label className="mt-4 flex items-start gap-3 text-[14px] leading-[1.45] text-[var(--oc-text)]">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--oc-accent)]" checked={sure} onChange={event => setSure(event.target.checked)} />
          {CONSENT_TEXT}
        </label>
        <button
          type="button"
          disabled={!sure || busy}
          onClick={() => { void accept() }}
          className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-full bg-[var(--oc-accent-solid)] text-[15px] font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Un instant…' : 'Continuer'}
        </button>
        <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Tu ne veux pas ? Demande à l’administrateur de supprimer ton compte, ou supprime-le toi-même une fois entré, depuis ton profil.</p>
      </section>
    </main>
  )
}
