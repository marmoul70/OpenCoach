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
                text-[10.5px]
                font-semibold
              "
            >
              Cette opération remplace
              les données actuelles.
            </p>

            <p
              className="
                mt-1
                text-[9.5px]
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
              dark:border-white/[0.06]
              dark:bg-[var(--oc-surface-muted)]
            "
          >
            <p
              className="
                text-[8.5px]
                font-semibold
                uppercase
                tracking-[0.08em]
                text-[var(--oc-muted-soft)]
              "
            >
              Sauvegarde sélectionnée
            </p>

            <p
              className="
                mt-1.5
                break-all
                text-[10.5px]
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
                text-[9px]
                font-semibold
                uppercase
                tracking-[0.07em]
                text-[var(--oc-muted-soft)]
              "
            >
              Archive OpenCoach
            </span>

            <input
              id="backup-import-file"
              type="file"
              accept=".zip,application/zip"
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
                text-[9.5px]
                text-[var(--oc-muted)]
                file:mr-3
                file:rounded-[7px]
                file:border-0
                file:bg-emerald-50
                file:px-2.5
                file:py-1.5
                file:text-[9px]
                file:font-semibold
                file:text-emerald-700
                dark:border-white/[0.07]
                dark:bg-[var(--oc-surface-muted)]
                dark:text-[var(--oc-muted-soft)]
                dark:file:bg-emerald-500/[0.08]
                dark:file:text-emerald-400
              "
            />

            <p
              className="
                mt-1.5
                text-[9px]
                text-[var(--oc-muted-soft)]
              "
            >
              Archive ZIP créée par
              OpenCoach.
            </p>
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
            dark:border-white/[0.06]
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
              text-[10px]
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
              text-[10px]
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
