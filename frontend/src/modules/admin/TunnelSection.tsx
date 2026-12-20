/**
 * Administration → Accès internet : le jeton du tunnel Cloudflare se colle
 * ici, sans console. Le serveur l'essaie à côté du tunnel en place et ne le
 * garde que s'il se connecte.
 */

import { useEffect, useState, type FormEvent } from 'react'

import { Globe, RotateCw, Power } from 'lucide-react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useNoAutofill } from '../settings/noAutofill'
import { fetchTunnel, restartTunnel, saveTunnelToken, stopTunnel, type TunnelState } from './tunnelApi'
import { tunnelHeadline } from './tunnelText'

const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[14px] text-[var(--oc-text)]'
const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'
const BUTTON = 'inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const CODE = 'rounded bg-[var(--oc-surface-muted)] px-1.5 py-0.5 font-mono text-[13px] text-[var(--oc-text)]'

const TONES = {
  ok: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
  warning: 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]',
  muted: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]',
}

export function TunnelSection() {
  const [state, setState] = useState<TunnelState | null>(null)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState<null | 'save' | 'restart' | 'stop'>(null)
  const [confirmStop, setConfirmStop] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const secret = useNoAutofill(true)

  useEffect(() => {
    let active = true
    fetchTunnel()
      .then(next => { if (active) setState(next) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'État du tunnel indisponible.') })
    return () => { active = false }
  }, [])

  async function run(kind: 'save' | 'restart' | 'stop', action: () => Promise<TunnelState>, done: string) {
    setBusy(kind)
    setMessage(null)
    setError(null)
    try {
      setState(await action())
      setMessage(done)
      if (kind === 'save') setToken('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action impossible.')
    } finally {
      setBusy(null)
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!token.trim()) return
    void run('save', () => saveTunnelToken(token), 'Jeton accepté : le tunnel est en place.')
  }

  if (!state) {
    return error ? <p role="alert" className="text-[13px] text-[var(--oc-danger)]">{error}</p> : null
  }
  const headline = tunnelHeadline(state)

  return (
    <div className="space-y-3">
      <section className={CARD} aria-label="État du tunnel">
        <div className="flex flex-wrap items-center gap-2">
          <Globe className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Tunnel Cloudflare</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${TONES[headline.tone]}`}>{headline.label}</span>
        </div>
        <p className="mt-2 text-[13px] leading-[1.55] text-[var(--oc-muted)]">{headline.text}</p>
        {state.tunnel_id && (
          <p className="mt-1 break-all text-[13px] text-[var(--oc-text-secondary)]">
            Tunnel {state.tunnel_id}{state.connected ? ` · ${state.connections} connexion${state.connections > 1 ? 's' : ''}` : ''}
          </p>
        )}
        {!state.installed && (
          <p className="mt-2 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
            Il s’installe avec la mise à jour d’OpenCoach, ou sans sudo : <code className={CODE}>./scripts/maintenance/install-cloudflared.sh</code>
          </p>
        )}
        {state.has_token && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => void run('restart', restartTunnel, 'Tunnel relancé.')}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              {busy === 'restart' ? 'Relance…' : 'Relancer'}
            </button>
            {state.service !== 'inactive' && (
              <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => setConfirmStop(true)}>
                <Power className="h-4 w-4" aria-hidden="true" />
                Couper
              </button>
            )}
          </div>
        )}
        {state.connected && state.legacy_active && (
          <p className="mt-3 rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[13px] leading-[1.55] text-[var(--oc-text)]">
            L’ancien tunnel installé avec sudo tourne encore à côté. Tu peux le retirer, sans coupure, avec{' '}
            <code className={CODE}>sudo systemctl disable --now cloudflared</code>
          </p>
        )}
      </section>

      {state.installed && (
        <form className={CARD} onSubmit={save} autoComplete="off" aria-label="Réglage du tunnel">
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">{state.has_token ? 'Changer de jeton' : 'Brancher le tunnel'}</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-[1.55] text-[var(--oc-muted)]">
            <li>Sur le site de Cloudflare, ouvre Zero Trust → Réseaux → Tunnels, puis crée un tunnel « Cloudflared » (ou ouvre le tien et touche « Configurer »).</li>
            <li>Copie la commande d’installation affichée, pour n’importe quel système : elle contient le jeton.</li>
            <li>Dans « Nom d’hôte public », relie ton domaine au service HTTP <code className={CODE}>localhost:80</code>.</li>
            <li>Colle la commande ou le jeton ci-dessous : OpenCoach l’essaie (30 s au plus) et ne le garde que s’il se connecte.</li>
          </ol>
          <label className="mt-3 block text-[13px] font-semibold text-[var(--oc-text)]">
            Jeton du tunnel
            <input
              {...secret}
              name="tunnel-jeton"
              type="password"
              className={FIELD}
              value={token}
              onChange={event => { setToken(event.target.value); setError(null); setMessage(null) }}
              placeholder={state.has_token ? 'Enregistré : colle un nouveau jeton pour le changer' : 'cloudflared service install eyJ…'}
              maxLength={4000}
            />
          </label>
          <button
            type="submit"
            disabled={busy !== null || !token.trim()}
            className="mt-3 min-h-11 rounded-full bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-hover)] disabled:opacity-50"
          >
            {busy === 'save' ? 'Essai du jeton…' : 'Essayer et enregistrer'}
          </button>
        </form>
      )}

      {message && <p role="status" className="rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[13px] text-[var(--oc-text)]">{message}</p>}
      {error && <p role="alert" className="text-[13px] text-[var(--oc-danger)]">{error}</p>}

      <ConfirmDialog
        open={confirmStop}
        title="Couper le tunnel ?"
        confirmLabel="Couper"
        tone="danger"
        busy={busy === 'stop'}
        onCancel={() => setConfirmStop(false)}
        onConfirm={() => { setConfirmStop(false); void run('stop', stopTunnel, 'Tunnel coupé.') }}
      >
        <p className="text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
          Si tu utilises OpenCoach depuis l’extérieur, la page ne répondra plus. Tu pourras le relancer depuis l’adresse locale de la VM, chez toi.
        </p>
      </ConfirmDialog>
    </div>
  )
}
