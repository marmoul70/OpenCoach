import {
  Archive,
  CheckCircle2,
  Clock3,
  HardDriveDownload,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react'

import type {
  BackupInfo,
  BackupStatus as BackupStatusInfo,
} from '../backupApi'

import {
  BackupStatus,
  DataMetric,
} from './parts'

import {
  formatHumanDate,
} from './utils'


interface DataHealthCardProps {
  status: BackupStatusInfo
  latest: BackupInfo | undefined
  creating: boolean
  handleBackup: () => Promise<void>
}


/** Carte « Protection des données » : état, bouton Sauvegarder, métriques. */
export function DataHealthCard({
  status,
  latest,
  creating,
  handleBackup,
}: DataHealthCardProps) {
  return (
    <section
      className="
        overflow-hidden
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-white/[0.065]
        dark:bg-[var(--oc-surface)]
      "
    >
      <div
        className="
          relative
          overflow-hidden
          px-4
          py-4
        "
      >
        <div
          className="
            pointer-events-none
            absolute
            -right-16
            -top-20
            h-44
            w-44
            rounded-full
            bg-emerald-500/[0.05]
            blur-3xl
          "
        />

        <div
          className="
            relative
            flex
            items-start
            justify-between
            gap-3
          "
        >
          <div
            className="
              flex
              min-w-0
              items-start
              gap-3
            "
          >
            <div
              className="
                flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center
                rounded-[11px]
                bg-emerald-50
                text-emerald-600
                dark:bg-emerald-500/[0.08]
                dark:text-emerald-400
              "
            >
              <ShieldCheck
                className="
                  h-[18px]
                  w-[18px]
                "
              />
            </div>

            <div>
              <div
                className="
                  flex
                  flex-wrap
                  items-center
                  gap-2
                "
              >
                <h3
                  className="
                    text-[14px]
                    font-bold
                    tracking-[-0.02em]
                    text-[var(--oc-text)]
                    dark:text-white
                  "
                >
                  Protection des données
                </h3>

                <BackupStatus
                  status={
                    status.status
                  }
                />
              </div>

              <p
                className="
                  mt-1
                  text-[10px]
                  text-[var(--oc-muted-soft)]
                  dark:text-[var(--oc-muted)]
                "
              >
                Sauvegarde automatique,
                archives et restauration
                OpenCoach.
              </p>
            </div>
          </div>


          <button
            type="button"
            disabled={creating}
            onClick={() =>
              void handleBackup()
            }
            className="
              flex
              h-8
              shrink-0
              items-center
              gap-1.5
              rounded-[8px]
              bg-emerald-600
              px-3
              text-[9.5px]
              font-semibold
              text-white
              transition
              hover:bg-emerald-700
              disabled:opacity-40
            "
          >
            {
              creating
                ? (
                    <LoaderCircle
                      className="
                        h-3
                        w-3
                        animate-spin
                      "
                    />
                  )
                : (
                    <HardDriveDownload
                      className="
                        h-3
                        w-3
                      "
                    />
                  )
            }

            Sauvegarder
          </button>
        </div>
      </div>


      <div
        className="
          grid
          grid-cols-3
          border-t
          border-[var(--oc-border)]
          dark:border-white/[0.06]
        "
      >
        <DataMetric
          icon={
            <Clock3
              className="
                h-3
                w-3
              "
            />
          }
          label="Automatique"
          value="Chaque nuit"
          secondary="03:00"
        />

        <DataMetric
          icon={
            <Archive
              className="
                h-3
                w-3
              "
            />
          }
          label="Rétention"
          value="7 jours"
        />

        <DataMetric
          icon={
            <CheckCircle2
              className="
                h-3
                w-3
              "
            />
          }
          label="Dernière"
          value={
            latest
              ? (
                  formatHumanDate(
                    latest.createdAt,
                  )
                )
              : 'Aucune'
          }
        />
      </div>
    </section>
  )
}
