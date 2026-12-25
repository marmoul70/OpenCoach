import { BACKUP_FILE_ACCEPT, isEncryptedBackup } from '../../../core/backup/encryptedBackup'
import {
  CircleAlert,
  LoaderCircle,
} from 'lucide-react'

import {
  SidePanel,
} from '../../../components/ui/SidePanel'


interface RestorePanelProps {
  restoreOpen: boolean
  restoreFilename: string | null
  restoreFile: File | null
  setRestoreFile: (file: File | null) => void
  restorePassphrase: string
  setRestorePassphrase: (value: string) => void
  restoring: boolean
  closeRestore: () => void
  handleRestore: () => Promise<void>
}


/** Panneau de confirmation de restauration (archive existante ou import). */
export function RestorePanel({
  restoreOpen,
  restoreFilename,
  restoreFile,
  setRestoreFile,
  restorePassphrase,
  setRestorePassphrase,
  restoring,
  closeRestore,
  handleRestore,
}: RestorePanelProps) {
  return (
    <SidePanel
      eyebrow="Sauvegarde"
      title="Restaurer une sauvegarde"
      open={restoreOpen}
      onClose={closeRestore}
    >
      <div className="space-y-4">

        <div
          className="
            flex
            items-start
            gap-2
            rounded-[10px]
            border
            border-amber-500/15
            bg-amber-50
            px-3
            py-2.5
            text-amber-700
            dark:bg-amber-500/[0.06]
            dark:text-amber-400
          "
        >
          <CircleAlert
            className="
              mt-px
              h-4
              w-4
              shrink-0
            "
          />

          <div>
            <p
              className="
                text-[13px]
                font-semibold
              "
            >
              Cette opération remplace
              les données actuelles.
            </p>

            <p
              className="
                mt-1
                text-[13px]
                leading-4
                opacity-80
              "
            >
              Une sauvegarde de sécurité
              sera créée automatiquement
              avant la restauration.
            </p>
          </div>
        </div>


        {restoreFilename ? (
          <div
            className="
              rounded-[10px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface-muted)]
              p-3
             
              dark:bg-[var(--oc-surface-muted)]
            "
          >
            <p
              className="
                text-[13px]
                font-semibold
                                                text-[var(--oc-muted-soft)]
              "
            >
              Sauvegarde sélectionnée
            </p>

            <p
              className="
                mt-1.5
                break-all
                text-[13px]
                font-semibold
                text-[var(--oc-text-secondary)]
                dark:text-[var(--oc-muted-soft)]
              "
            >
              {restoreFilename}
            </p>
          </div>

        ) : (

          <label>
            <span
              className="
                mb-1.5
                block
                text-[13px]
                font-semibold
                                                text-[var(--oc-muted-soft)]
              "
            >
              Archive OpenCoach
            </span>

            <input
              id="backup-import-file"
              type="file"
              accept={BACKUP_FILE_ACCEPT}
              onChange={event => {
                setRestoreFile(
                  event.target
                    .files?.[0]
                  ?? null,
                )
              }}
              className="
                block
                w-full
                rounded-[9px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-surface-muted)]
                p-2
                text-[13px]
                text-[var(--oc-muted)]
                file:mr-3
                file:rounded-[7px]
                file:border-0
                file:bg-[var(--oc-accent-soft)]
                file:px-2.5
                file:py-1.5
                file:text-[13px]
                file:font-semibold
                file:text-[var(--oc-accent)]
               
                dark:bg-[var(--oc-surface-muted)]
                dark:text-[var(--oc-muted-soft)]
                dark:file:bg-[var(--oc-accent-soft)]
                dark:file:text-[var(--oc-accent)]
              "
            />

            <p
              className="
                mt-1.5
                text-[13px]
                text-[var(--oc-muted-soft)]
              "
            >
              Archive ZIP créée par OpenCoach, ou copie chiffrée du NAS (.zip.enc).
            </p>
          </label>
        )}

        {!restoreFilename && isEncryptedBackup(restoreFile) && (
          <label className="block text-[13px] font-semibold text-[var(--oc-text)]">
            Phrase secrète de la copie
            <input
              type="password"
              autoComplete="off"
              value={restorePassphrase}
              onChange={event => setRestorePassphrase(event.target.value)}
              className="mt-1.5 w-full rounded-[9px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[16px] font-normal text-[var(--oc-text)] sm:text-[14px]"
            />
            <span className="mt-1.5 block font-normal text-[var(--oc-muted)]">
              Celle choisie dans « Copie vers le NAS » pour chiffrer les copies.
            </span>
          </label>
        )}


        <div
          className="
            flex
            justify-end
            gap-2
            border-t
            border-[var(--oc-border)]
            pt-3
           
          "
        >
          <button
            type="button"
            disabled={restoring}
            onClick={closeRestore}
            className="
              h-8
              rounded-[8px]
              px-3
              text-[13px]
              font-semibold
              text-[var(--oc-muted-soft)]
              hover:bg-[var(--oc-surface-muted)]
              hover:text-[var(--oc-text-secondary)]
              dark:hover:bg-[var(--oc-surface-hover)]
            "
          >
            Annuler
          </button>

          <button
            type="button"
            disabled={
              restoring
              || (
                !restoreFilename
                && !restoreFile
              )
              || (
                !restoreFilename
                && isEncryptedBackup(restoreFile)
                && !restorePassphrase
              )
            }
            onClick={() =>
              void handleRestore()
            }
            className="
              flex
              h-8
              items-center
              gap-1.5
              rounded-[8px]
              bg-amber-500
              px-3
              text-[13px]
              font-semibold
              text-white
              transition
              hover:bg-amber-600
              disabled:cursor-not-allowed
              disabled:bg-[var(--oc-surface-muted)]
              disabled:text-[var(--oc-muted-soft)]
              dark:disabled:bg-[var(--oc-surface-muted)]
            "
          >
            {restoring && (
              <LoaderCircle
                className="
                  h-3
                  w-3
                  animate-spin
                "
              />
            )}

            Restaurer les données
          </button>
        </div>
      </div>
    </SidePanel>
  )
}
