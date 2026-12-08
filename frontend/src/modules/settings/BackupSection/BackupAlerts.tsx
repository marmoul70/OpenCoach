import {
  CircleAlert,
} from 'lucide-react'

import type {
  BackupStatus as BackupStatusInfo,
} from '../backupApi'

import {
  formatHumanDate,
} from './utils'


interface BackupAlertsProps {
  status: BackupStatusInfo
  error: string | null
}


/** Alertes : échec de la sauvegarde automatique, erreur de chargement. */
export function BackupAlerts({
  status,
  error,
}: BackupAlertsProps) {
  return (
    <>
    {status.status === 'failed' && (
      <div
        className="
          flex
          items-start
          gap-2
          rounded-[10px]
          border
          border-red-500/15
          bg-red-50
          px-3
          py-2.5
          text-red-600
          dark:bg-red-500/[0.06]
          dark:text-red-400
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
            La dernière sauvegarde
            automatique a échoué.
          </p>

          {status.executedAt && (
            <p
              className="
                mt-1
                text-[13px]
                opacity-75
              "
            >
              {
                formatHumanDate(
                  status.executedAt,
                )
              }
            </p>
          )}

          {status.error && (
            <p
              className="
                mt-1
                text-[13px]
                opacity-75
              "
            >
              {status.error}
            </p>
          )}
        </div>
      </div>
    )}


    {error && (
      <div
        className="
          flex
          items-start
          gap-2
          rounded-[10px]
          border
          border-red-500/15
          bg-red-50
          px-3
          py-2.5
          text-[13px]
          text-red-600
          dark:bg-red-500/[0.06]
          dark:text-red-400
        "
      >
        <CircleAlert
          className="
            mt-px
            h-3.5
            w-3.5
            shrink-0
          "
        />

        {error}
      </div>
    )}
    </>
  )
}
