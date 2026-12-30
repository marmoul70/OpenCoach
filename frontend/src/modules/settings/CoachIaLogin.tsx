/**
 * Réglages → CoachIA : brancher son abonnement Claude sans terminal.
 * Le serveur lance `claude setup-token` ; l'athlète se connecte à Claude dans
 * son navigateur, puis recopie ici le code donné. Le jeton n'est jamais affiché.
 */

import { ExternalLink } from 'lucide-react'
import { useEffect, useState, type KeyboardEvent } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import {
  cancelSubscriptionLogin,
  finishSubscriptionLogin,
  startSubscriptionLogin,
  type CoachIaModel,
} from '../coachIa/coachIaApi'
import { looksAutofilled, useNoAutofill } from './noAutofill'
import { ErrorText } from '../../components/ui/ErrorText'


const PRIMARY = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-50'
const SECONDARY = 'inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'

export function CoachIaLogin({ model, disabled, connected }: { model: CoachIaModel, disabled: boolean, connected: boolean }) {
  const { toast } = useToast()
  const [url, setUrl] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<null | 'start' | 'finish'>(null)
  const [error, setError] = useState<string | null>(null)
  const codeField = useNoAutofill()

  // Page quittée en cours de route : le serveur arrête la commande.
  useEffect(() => () => { if (url) void cancelSubscriptionLogin() }, [url])

  async function start() {
    setError(null)
    setBusy('start')
    try {
      setUrl(await startSubscriptionLogin())
      setCode('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Connexion impossible pour le moment.')
    } finally {
      setBusy(null)
    }
  }

  async function finish() {
    if (!code.trim()) return
    // Vérifié avant l'envoi : un code refusé par le serveur oblige à tout relancer.
    if (looksAutofilled(code)) {
      setError('Ce n’est pas le code de Claude (le navigateur a peut-être rempli le champ) : colle le code affiché par Claude.')
      return
    }
    setError(null)
    setBusy('finish')
    try {
      await finishSubscriptionLogin(code.trim(), model)
      setUrl(null)
      setCode('')
      toast({ type: 'success', title: 'Abonnement branché', message: 'CoachIA utilise maintenant ton abonnement Claude.' })
    } catch (reason) {
      // Un code refusé termine la connexion côté serveur : il faut la relancer.
      setUrl(null)
      setError(reason instanceof Error ? reason.message : 'Code refusé.')
    } finally {
      setBusy(null)
    }
  }

  function cancel() {
    setUrl(null)
    setCode('')
    void cancelSubscriptionLogin()
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Le champ est dans le formulaire des réglages : Entrée valide le code, pas le formulaire.
    if (event.key === 'Enter') {
      event.preventDefault()
      void finish()
    }
  }

  return (
    <div className="space-y-3 rounded-[12px] bg-[var(--oc-surface-muted)] p-3 sm:p-4">
      {url === null ? (
        <>
          <p className="text-[14px] leading-5 text-[var(--oc-muted)]">
            Le plus simple : connecte-toi à Claude dans ton navigateur, puis recopie ici le code qu’il te donne. Rien à installer.
          </p>
          <button type="button" className={PRIMARY} disabled={disabled || busy !== null} onClick={() => void start()}>
            {busy === 'start' ? 'Préparation…' : connected ? 'Me reconnecter à Claude' : 'Me connecter à Claude'}
          </button>
        </>
      ) : (
        <ol className="space-y-3">
          <li className="space-y-2">
            <p className="text-[14px] font-semibold text-[var(--oc-text)]">1. Connecte-toi à Claude</p>
            <a href={url} target="_blank" rel="noopener noreferrer" className={PRIMARY}>
              Ouvrir la connexion Claude
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </li>
          <li className="space-y-2">
            <label htmlFor="coach-ia-code" className="block text-[14px] font-semibold text-[var(--oc-text)]">2. Colle le code affiché par Claude</label>
            <input
              id="coach-ia-code"
              type="text"
              {...codeField}
              value={code}
              onChange={event => setCode(event.target.value)}
              onKeyDown={onKeyDown}
              className="min-h-11 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] text-[var(--oc-text)] outline-none focus:border-[var(--oc-accent)]"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={PRIMARY} disabled={!code.trim() || busy !== null} onClick={() => void finish()}>
                {busy === 'finish' ? 'Vérification…' : 'Valider'}
              </button>
              <button type="button" className={SECONDARY} disabled={busy !== null} onClick={cancel}>Annuler</button>
            </div>
            <p className="text-[13px] leading-5 text-[var(--oc-muted)]">Le lien reste valable 10 minutes.</p>
          </li>
        </ol>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
