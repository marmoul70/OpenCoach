/**
 * Copie automatique de la sauvegarde de nuit vers le NAS (partage réseau ou
 * dossier monté), réglée dans un panneau (`ExportPanel`).
 */

import { useEffect, useState } from 'react'

import { HardDrive, Lock, LockOpen } from 'lucide-react'

import { EncryptionPanel } from './EncryptionPanel'
import { ExportPanel } from './ExportPanel'
import { fetchBackupExport, runBackupExport, type BackupExportState } from './exportApi'
import { ErrorText } from '../../../components/ui/ErrorText'

function formatMoment(value: string): string {
  return new Date(value).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

export function ExportCard() {
  const [state, setState] = useState<BackupExportState | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [sealing, setSealing] = useState(false)

  useEffect(() => {
    fetchBackupExport().then(setState).catch(() => setState(null))
  }, [])

  async function copyNow() {
    setBusy(true)
    setMessage(null)
    setError(null)
    try {
      const result = await runBackupExport()
      setMessage(`${result.filename} copiée dans ${result.directory}.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Copie impossible.')
    } finally {
      setBusy(false)
      fetchBackupExport().then(setState).catch(() => undefined)
    }
  }

  if (!state) return null

  const paused = state.settings !== null && !state.settings.enabled
  const linkButton = 'inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'

  return (
    <section className="space-y-2.5 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4" aria-label="Copie vers le NAS">
      <div className="flex items-center gap-2">
        <HardDrive className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Copie vers le NAS</h3>
      </div>
      {state.configured ? (
        <>
          <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
            Chaque sauvegarde de nuit est copiée dans <span className="break-all font-semibold text-[var(--oc-text)]">{state.directory}</span>,
            conservée {state.retention_days} jours.
          </p>
          {state.settings && (
            <p className="text-[13px] leading-[1.55]">
              {state.settings.encrypted
                ? <><Lock className="mr-1 inline h-3.5 w-3.5 align-[-2px] text-[var(--oc-accent)]" aria-hidden="true" /><span className="text-[var(--oc-text)]">Copies chiffrées par ta phrase secrète (.zip.enc).</span></>
                : <><LockOpen className="mr-1 inline h-3.5 w-3.5 align-[-2px] text-[var(--oc-warning)]" aria-hidden="true" /><span className="text-[var(--oc-text-secondary)]">Copies en clair : quiconque accède au NAS peut les lire.</span></>}
              {' '}
              <button type="button" onClick={() => setSealing(true)} className="oc-tap font-semibold text-[var(--oc-accent)] hover:underline">
                {state.settings.encrypted ? 'Changer' : 'Chiffrer les copies'}
              </button>
            </p>
          )}
          {state.source === 'env' && (
            <p className="text-[13px] text-[var(--oc-text-secondary)]">Réglée dans le fichier .env : touche « Régler » pour la reprendre ici.</p>
          )}
          {state.last && (
            <p className={`text-[13px] ${state.last.status === 'success' ? 'text-[var(--oc-text-secondary)]' : 'text-[var(--oc-danger)]'}`}>
              {state.last.status === 'success'
                ? `Dernière copie réussie le ${formatMoment(state.last.executed_at)}.`
                : `Dernière copie en échec le ${formatMoment(state.last.executed_at)} : ${state.last.error}`}
            </p>
          )}
        </>
      ) : (
        <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
          {paused
            ? 'Copie coupée : les sauvegardes restent sur la VM. Touche « Régler » pour la remettre.'
            : 'Aucune copie : les sauvegardes restent seulement sur la VM. Règle ton NAS pour en garder une copie ailleurs.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setEditing(true)} className={linkButton}>
          {state.configured || paused ? 'Régler' : 'Régler le NAS'}
        </button>
        {state.configured && (
          <button type="button" disabled={busy} onClick={() => void copyNow()} className={linkButton}>
            {busy ? 'Copie…' : 'Copier la dernière sauvegarde maintenant'}
          </button>
        )}
      </div>
      {message && <p className="break-all text-[13px] text-[var(--oc-accent)]">{message}</p>}
      {error && <ErrorText>{error}</ErrorText>}
      {sealing && state.settings && (
        <EncryptionPanel
          encrypted={Boolean(state.settings.encrypted)}
          onClose={() => setSealing(false)}
          onSaved={(next, text) => { setState(next); setMessage(text); setError(null) }}
        />
      )}
      {editing && (
        <ExportPanel
          state={state}
          onClose={() => setEditing(false)}
          onSaved={next => { setState(next); setMessage(null); setError(null) }}
        />
      )}
    </section>
  )
}
