/**
 * Copie automatique de la sauvegarde de nuit vers un dossier externe
 * (NAS). Le dossier se règle dans le .env (OPENCOACH_BACKUP_EXPORT_DIR).
 */

import { useEffect, useState } from 'react'

import { HardDrive } from 'lucide-react'

import { fetchBackupExport, runBackupExport, type BackupExportState } from './exportApi'

function formatMoment(value: string): string {
  return new Date(value).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

export function ExportCard() {
  const [state, setState] = useState<BackupExportState | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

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

  return (
    <section className="space-y-2.5 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4" aria-label="Copie vers un dossier externe">
      <div className="flex items-center gap-2">
        <HardDrive className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Copie vers un dossier externe</h3>
      </div>
      {state.configured ? (
        <>
          <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
            Chaque sauvegarde de nuit est copiée dans <span className="font-semibold text-[var(--oc-text)]">{state.directory}</span>,
            conservée {state.retention_days} jours.
          </p>
          {state.last && (
            <p className={`text-[13px] ${state.last.status === 'success' ? 'text-[var(--oc-text-secondary)]' : 'text-[var(--oc-danger)]'}`}>
              {state.last.status === 'success'
                ? `Dernière copie réussie le ${formatMoment(state.last.executed_at)}.`
                : `Dernière copie en échec le ${formatMoment(state.last.executed_at)} : ${state.last.error}`}
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void copyNow()}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50"
          >
            {busy ? 'Copie…' : 'Copier la dernière sauvegarde maintenant'}
          </button>
        </>
      ) : (
        <p className="text-[13px] leading-[1.55] text-[var(--oc-muted)]">
          Aucun dossier configuré : les sauvegardes restent sur la VM. Quand ton NAS sera monté
          (par exemple sur /mnt/nas/opencoach), ajoute <code>OPENCOACH_BACKUP_EXPORT_DIR</code> dans le .env
          et chaque sauvegarde de nuit y sera copiée.
        </p>
      )}
      {message && <p className="text-[13px] text-[var(--oc-accent)]">{message}</p>}
      {error && <p className="text-[13px] text-[var(--oc-danger)]">{error}</p>}
    </section>
  )
}
