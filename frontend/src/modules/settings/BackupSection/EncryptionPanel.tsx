/**
 * Chiffrement des copies du NAS : la sauvegarde contient la base de tous les comptes
 * et la clé secrète d'OpenCoach. Chiffrée par une phrase que l'administrateur garde
 * ailleurs que sur la VM, la copie reste illisible pour qui accède au NAS.
 */

import { useState, type FormEvent } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { removeExportEncryption, saveExportEncryption, type BackupExportState } from './exportApi'
import { ErrorText } from '../../../components/ui/ErrorText'

const MIN_LENGTH = 12
const FIELD = 'mt-1.5 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[16px] font-normal text-[var(--oc-text)] sm:text-[14px]'

export function EncryptionPanel({ encrypted, onClose, onSaved }: {
  encrypted: boolean
  onClose: () => void
  onSaved: (state: BackupExportState, message: string) => void
}) {
  const [passphrase, setPassphrase] = useState('')
  const [confirm, setConfirm] = useState('')
  const [kept, setKept] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const tooShort = passphrase.trim().length < MIN_LENGTH
  const mismatch = confirm.length > 0 && confirm !== passphrase
  const ready = !tooShort && confirm === passphrase && kept

  async function run(action: () => Promise<BackupExportState>, message: string) {
    setBusy(true)
    setError(null)
    try {
      onSaved(await action(), message)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Réglage non enregistré.')
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (ready) void run(() => saveExportEncryption(passphrase), 'Les prochaines copies seront chiffrées.')
  }

  return (
    <PagePanel eyebrow="Copie vers le NAS" title={encrypted ? 'Changer la phrase secrète' : 'Chiffrer les copies'} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">
          Une sauvegarde contient les données de tous les comptes et la clé secrète d’OpenCoach. Chiffrée, la copie du NAS
          (fichier <span className="font-semibold">.zip.enc</span>) ne se lit qu’avec ta phrase secrète. Les sauvegardes gardées sur la VM ne changent pas.
        </p>
        <p className="rounded-[10px] border border-[var(--oc-warning)]/40 bg-[var(--oc-warning-soft)] p-3 text-[13px] leading-[1.5] text-[var(--oc-text)]">
          Note-la ailleurs que sur cette machine (gestionnaire de mots de passe, papier rangé). Si la VM est perdue et que tu
          n’as plus la phrase, les copies du NAS sont perdues aussi : personne ne peut les ouvrir.
        </p>
        <label className="block text-[13px] font-semibold text-[var(--oc-text)]">
          Phrase secrète
          <input type="password" autoComplete="new-password" value={passphrase} onChange={event => setPassphrase(event.target.value)} className={FIELD} />
          <span className="mt-1 block font-normal text-[var(--oc-muted)]">{MIN_LENGTH} caractères au moins : plusieurs mots qui ne vont pas ensemble, c’est bien.</span>
        </label>
        <label className="block text-[13px] font-semibold text-[var(--oc-text)]">
          Encore une fois
          <input type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} className={FIELD} />
          {mismatch && <span role="status" className="mt-1 block font-normal text-[var(--oc-danger)]">Les deux phrases ne sont pas identiques.</span>}
        </label>
        <label className="flex items-start gap-2 text-[14px] text-[var(--oc-text)]">
          <input type="checkbox" checked={kept} onChange={event => setKept(event.target.checked)} className="mt-1 h-4 w-4 accent-[var(--oc-accent)]" />
          J’ai noté la phrase secrète ailleurs que sur cette machine.
        </label>
        {encrypted && (
          <p className="text-[13px] text-[var(--oc-muted)]">Les copies déjà sur le NAS gardent l’ancienne phrase.</p>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!ready || busy} className="inline-flex min-h-10 items-center rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
            {busy ? 'Enregistrement…' : 'Chiffrer les copies'}
          </button>
          {encrypted && (
            <button type="button" disabled={busy} onClick={() => void run(removeExportEncryption, 'Les prochaines copies partiront en clair.')} className="inline-flex min-h-10 items-center rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text-secondary)] disabled:opacity-50">
              Ne plus chiffrer
            </button>
          )}
        </div>
      </form>
    </PagePanel>
  )
}
