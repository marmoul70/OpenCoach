import {
  Archive,
  Download,
  LoaderCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react'

import {
  backupDownloadUrl,
} from '../backupApi'

import type {
  BackupInfo,
} from '../backupApi'

import {
  formatHumanDate,
  formatBytes,
} from './utils'


export function BackupRow({
  backup,
  divided,
  deleting,
  onRestore,
  onDelete,
}: {
  backup: BackupInfo
  divided: boolean
  deleting: boolean
  onRestore: () => void
  onDelete: () => void
}) {
  return (
    <div
      className={[
        (
          'flex items-center '
          + 'gap-3 px-4 py-3'
        ),
        divided
          ? (
              'border-t '
              + 'border-[var(--oc-border)] '
              + 'dark:border-white/[0.06]'
            )
          : '',
      ].join(' ')}
    >
      <div
        className="
          flex
          h-8
          w-8
          shrink-0
          items-center
          justify-center
          rounded-[9px]
          bg-emerald-50
          text-emerald-600
          dark:bg-emerald-500/[0.07]
          dark:text-emerald-400
        "
      >
        <Archive
          className="
            h-3.5
            w-3.5
          "
        />
      </div>


      <div
        className="
          min-w-0
          flex-1
        "
      >
        <p
          className="
            text-[10.5px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {
            formatHumanDate(
              backup.createdAt,
            )
          }
        </p>

        <p
          className="
            mt-0.5
            text-[8.5px]
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          {
            formatBytes(
              backup.sizeBytes,
            )
          }
        </p>
      </div>


      <div
        className="
          flex
          items-center
          gap-1
        "
      >
        <a
          href={
            backupDownloadUrl(
              backup.filename,
            )
          }
          aria-label="Télécharger"
          title="Télécharger"
          className="
            flex
            h-8
            w-8
            items-center
            justify-center
            rounded-[8px]
            text-[var(--oc-muted-soft)]
            transition
            hover:bg-emerald-50
            hover:text-emerald-600
            dark:hover:bg-emerald-500/[0.07]
          "
        >
          <Download
            className="
              h-3.5
              w-3.5
            "
          />
        </a>

        <button
          type="button"
          aria-label="Restaurer"
          title="Restaurer"
          onClick={onRestore}
          className="
            flex
            h-8
            w-8
            items-center
            justify-center
            rounded-[8px]
            text-[var(--oc-muted-soft)]
            transition
            hover:bg-amber-50
            hover:text-amber-600
            dark:hover:bg-amber-500/[0.07]
          "
        >
          <RotateCcw
            className="
              h-3.5
              w-3.5
            "
          />
        </button>

        <button
          type="button"
          disabled={deleting}
          aria-label="Supprimer"
          title="Supprimer"
          onClick={onDelete}
          className="
            flex
            h-8
            w-8
            items-center
            justify-center
            rounded-[8px]
            text-[var(--oc-muted-soft)]
            transition
            hover:bg-red-50
            hover:text-red-500
            disabled:opacity-40
            dark:hover:bg-red-500/[0.06]
          "
        >
          {
            deleting
              ? (
                  <LoaderCircle
                    className="
                      h-3.5
                      w-3.5
                      animate-spin
                    "
                  />
                )
              : (
                  <Trash2
                    className="
                      h-3.5
                      w-3.5
                    "
                  />
                )
          }
        </button>
      </div>
    </div>
  )
}
