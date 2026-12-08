import {
  Archive,
  LoaderCircle,
  Upload,
} from 'lucide-react'

import type {
  BackupInfo,
} from '../backupApi'

import {
  BackupRow,
} from './BackupRow'


interface ArchivesCardProps {
  backups: BackupInfo[]
  loading: boolean
  deleting: string | null
  openUploadRestore: () => void
  openExistingRestore: (filename: string) => void
  handleDelete: (backup: BackupInfo) => Promise<void>
}


/** Liste des archives disponibles, avec import d’un ZIP. */
export function ArchivesCard({
  backups,
  loading,
  deleting,
  openUploadRestore,
  openExistingRestore,
  handleDelete,
}: ArchivesCardProps) {
  return (
    <section
      className="
        overflow-hidden
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
       
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
          gap-3
          border-b
          border-[var(--oc-border)]
          px-4
          py-3
         
        "
      >
        <div>
          <p
            className="
              text-[13px]
              font-bold
                                          text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-muted)]
            "
          >
            Archives
          </p>

          <p
            className="
              mt-1
              text-[13px]
              font-semibold
              text-[var(--oc-text-secondary)]
              dark:text-[var(--oc-muted-soft)]
            "
          >
            Sauvegardes disponibles
          </p>
        </div>


        <button
          type="button"
          onClick={
            openUploadRestore
          }
          className="
            flex
            h-8
            items-center
            gap-1.5
            rounded-[8px]
            border
            border-[var(--oc-success)]/30
            px-2.5
            text-[13px]
            font-semibold
            text-[var(--oc-success)]
            transition
            hover:border-[var(--oc-success)]/30
            hover:bg-[var(--oc-success-soft)]
           
           
           
          "
        >
          <Upload
            className="
              h-3
              w-3
            "
          />

          Importer
        </button>
      </div>


      {loading ? (
        <div
          className="
            flex
            justify-center
            py-8
          "
        >
          <LoaderCircle
            className="
              h-5
              w-5
              animate-spin
              text-[var(--oc-success)]
            "
          />
        </div>

      ) : backups.length === 0 ? (

        <div
          className="
            px-4
            py-7
            text-center
          "
        >
          <Archive
            className="
              mx-auto
              h-5
              w-5
              text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-text-secondary)]
            "
          />

          <p
            className="
              mt-2
              text-[13px]
              text-[var(--oc-muted-soft)]
              dark:text-[var(--oc-muted)]
            "
          >
            Aucune sauvegarde disponible.
          </p>
        </div>

      ) : (

        <div>
          {backups.map(
            (
              backup,
              index,
            ) => (
              <BackupRow
                key={
                  backup.filename
                }
                backup={backup}
                divided={
                  index > 0
                }
                deleting={
                  deleting
                  === backup.filename
                }
                onRestore={() =>
                  openExistingRestore(
                    backup.filename,
                  )
                }
                onDelete={() =>
                  void handleDelete(
                    backup,
                  )
                }
              />
            ),
          )}
        </div>
      )}
    </section>
  )
}
