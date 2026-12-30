/**
 * Réglage de la copie des sauvegardes vers le NAS, dans un panneau : partage
 * réseau (SMB, sur n'importe quel NAS) ou dossier déjà monté sur la VM. « Tester » écrit
 * puis efface un petit fichier sans rien enregistrer.
 */

import { useState, type FormEvent } from 'react'

import { HardDrive, Network } from 'lucide-react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useNoAutofill } from '../noAutofill'
import {
  draftFrom,
  saveExportSettings,
  testExportSettings,
  type BackupExportState,
  type ExportDraft,
  type ExportMode,
} from './exportApi'
import { ErrorText } from '../../../components/ui/ErrorText'

const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[14px] text-[var(--oc-text)]'
const LABEL = 'block text-[13px] font-semibold text-[var(--oc-text)]'
const HINT = 'mt-1 block text-[13px] font-normal leading-[1.45] text-[var(--oc-muted)]'

const MODES: { id: ExportMode; label: string; hint: string; Icon: typeof Network }[] = [
  { id: 'smb', label: 'Partage du NAS', hint: 'OpenCoach écrit lui-même dans le dossier partagé.', Icon: Network },
  { id: 'folder', label: 'Dossier de la VM', hint: 'Un dossier déjà monté sur la VM.', Icon: HardDrive },
]

export function ExportPanel({ state, onClose, onSaved }: {
  state: BackupExportState | null
  onClose: () => void
  onSaved: (state: BackupExportState) => void
}) {
  const [draft, setDraft] = useState<ExportDraft>(() => draftFrom(state))
  const [busy, setBusy] = useState<null | 'test' | 'save'>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const plain = useNoAutofill(false)
  const secret = useNoAutofill(true)
  const stored = state?.settings
  const keepsPassword = Boolean(
    stored?.has_password && stored.smb_host === draft.smb_host.trim() && stored.smb_username === draft.smb_username.trim(),
  )

  function update<K extends keyof ExportDraft>(key: K, value: ExportDraft[K]) {
    setDraft(current => ({ ...current, [key]: value }))
    setMessage(null)
    setError(null)
  }

  async function run(kind: 'test' | 'save', action: () => Promise<void>) {
    setBusy(kind)
    setMessage(null)
    setError(null)
    try {
      await action()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action impossible.')
    } finally {
      setBusy(null)
    }
  }

  const test = () => run('test', async () => {
    const result = await testExportSettings(draft)
    setMessage(`C’est bon : OpenCoach peut écrire dans ${result.destination}.`)
  })

  function save(event: FormEvent) {
    event.preventDefault()
    void run('save', async () => {
      onSaved(await saveExportSettings(draft))
      onClose()
    })
  }

  return (
    <PagePanel eyebrow="Sauvegardes" title="Copie vers le NAS" onClose={onClose}>
      <form className="space-y-4" onSubmit={save} autoComplete="off">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Destination">
          {MODES.map(({ id, label, hint, Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={draft.mode === id}
              onClick={() => update('mode', id)}
              className={`rounded-[14px] border p-3 text-left transition ${draft.mode === id
                ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]'
                : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:border-[var(--oc-border-strong)]'}`}
            >
              <Icon className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
              <span className="mt-1.5 block text-[14px] font-semibold text-[var(--oc-text)]">{label}</span>
              <span className="mt-0.5 block text-[13px] leading-[1.4] text-[var(--oc-muted)]">{hint}</span>
            </button>
          ))}
        </div>

        {draft.mode === 'smb' ? (
          <>
            <section aria-label="À préparer sur le NAS" className="rounded-[12px] bg-[var(--oc-surface-muted)] p-3">
              <p className="text-[13px] font-semibold text-[var(--oc-text)]">D’abord, sur ton NAS</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
                <li>Choisis ou crée le dossier qui recevra les sauvegardes.</li>
                <li>
                  <span className="font-semibold text-[var(--oc-text)]">Active son partage réseau en SMB</span> (parfois appelé « partage Windows »
                  ou « Samba ») : sans lui, OpenCoach ne voit pas le dossier.
                </li>
                <li>
                  <span className="font-semibold text-[var(--oc-text)]">Configure un utilisateur avec un mot de passe</span> qui a le droit d’écrire
                  dans ce partage. L’accès invité, sans mot de passe, ne marche pas.
                </li>
              </ol>
              <p className="mt-1.5 text-[13px] leading-[1.5] text-[var(--oc-muted)]">Rien à installer ni à monter sur la VM.</p>
            </section>
            <label className={LABEL}>
              Adresse du NAS
              <input {...plain} className={FIELD} value={draft.smb_host} onChange={event => update('smb_host', event.target.value)} placeholder="192.168.1.20" maxLength={255} required />
              <span className={HINT}>Son adresse IP sur ton réseau, celle qui ouvre l’interface du NAS dans le navigateur (par exemple 192.168.1.20). Mieux qu’un nom en .local.</span>
            </label>
            <label className={LABEL}>
              Dossier partagé
              <input {...plain} className={FIELD} value={draft.smb_share} onChange={event => update('smb_share', event.target.value)} placeholder="opencoach-backup" maxLength={500} required />
              <span className={HINT}>Le nom du partage SMB, seul (pas son chemin). Tu peux aussi coller le chemin ou l’adresse du dossier : OpenCoach garde le dernier dossier.</span>
            </label>
            <label className={LABEL}>
              Sous-dossier <span className="font-normal text-[var(--oc-muted)]">(facultatif, créé s’il manque)</span>
              <input {...plain} className={FIELD} value={draft.smb_path} onChange={event => update('smb_path', event.target.value)} placeholder="OpenCoach" maxLength={500} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                Utilisateur du NAS
                <input {...plain} className={FIELD} value={draft.smb_username} onChange={event => update('smb_username', event.target.value)} maxLength={255} required />
              </label>
              <label className={LABEL}>
                Mot de passe
                <input
                  {...secret}
                  name="nas-mot-de-passe"
                  type="password"
                  className={FIELD}
                  value={draft.password}
                  onChange={event => update('password', event.target.value)}
                  placeholder={keepsPassword ? 'Enregistré : laisse vide' : ''}
                  maxLength={500}
                />
              </label>
            </div>
          </>
        ) : (
          <label className={LABEL}>
            Dossier sur la VM
            <input {...plain} className={FIELD} value={draft.folder_path} onChange={event => update('folder_path', event.target.value)} placeholder="/mnt/nas/opencoach" maxLength={500} required />
            <span className={HINT}>Le partage doit déjà être monté : s’il ne l’est pas, la copie échoue au lieu d’écrire sur la VM.</span>
          </label>
        )}

        <label className={LABEL}>
          Garder les sauvegardes sur le NAS pendant
          <span className="mt-1 flex items-center gap-2">
            <input
              className={`${FIELD} mt-0 w-24`}
              type="number"
              inputMode="numeric"
              min={1}
              max={3650}
              value={draft.retention_days}
              onChange={event => update('retention_days', Number(event.target.value) || 1)}
            />
            <span className="text-[14px] font-normal text-[var(--oc-text-secondary)]">jours</span>
          </span>
          <span className={HINT}>Les plus anciennes archives OpenCoach y sont effacées, jamais tes autres fichiers.</span>
        </label>

        <label className="flex items-start gap-2.5 text-[14px] text-[var(--oc-text)]">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 accent-[var(--oc-accent)]"
            checked={draft.enabled}
            onChange={event => update('enabled', event.target.checked)}
          />
          <span>Copier chaque sauvegarde de nuit sur le NAS</span>
        </label>

        {message && <p role="status" className="rounded-[10px] bg-[var(--oc-accent-soft)] px-3 py-2 text-[13px] text-[var(--oc-text)]">{message}</p>}
        {error && <ErrorText>{error}</ErrorText>}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void test()}
            className="min-h-11 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50"
          >
            {busy === 'test' ? 'Test…' : 'Tester'}
          </button>
          <button
            type="submit"
            disabled={busy !== null}
            className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white transition hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-50"
          >
            {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </PagePanel>
  )
}
