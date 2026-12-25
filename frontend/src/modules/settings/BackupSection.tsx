import {
  ArchivesCard,
} from './BackupSection/ArchivesCard'
import { ExportCard } from './BackupSection/ExportCard'

import {
  BackupAlerts,
} from './BackupSection/BackupAlerts'

import {
  DataHealthCard,
} from './BackupSection/DataHealthCard'

import {
  RestorePanel,
} from './BackupSection/RestorePanel'

import {
  useBackups,
} from './BackupSection/useBackups'


export function BackupSection() {
  const backup =
    useBackups()

  return (
    <>

      <div className="space-y-3">

        {/* =============================================
            DATA HEALTH
            ============================================= */}

        <DataHealthCard
          status={backup.status}
          latest={backup.latest}
          creating={backup.creating}
          handleBackup={backup.handleBackup}
        />


        {/* =============================================
            STATUS / ERROR
            ============================================= */}

        <BackupAlerts
          status={backup.status}
          error={backup.error}
        />


        {/* =============================================
            ARCHIVES
            ============================================= */}

        <ExportCard />

        <ArchivesCard
          backups={backup.backups}
          loading={backup.loading}
          deleting={backup.deleting}
          openUploadRestore={backup.openUploadRestore}
          openExistingRestore={backup.openExistingRestore}
          handleDelete={backup.handleDelete}
        />
      </div>


      {/* =============================================
          RESTORE MODAL
          ============================================= */}

      <RestorePanel
        restoreOpen={backup.restoreOpen}
        restoreFilename={backup.restoreFilename}
        restoreFile={backup.restoreFile}
        setRestoreFile={backup.setRestoreFile}
        restorePassphrase={backup.restorePassphrase}
        setRestorePassphrase={backup.setRestorePassphrase}
        restoring={backup.restoring}
        closeRestore={backup.closeRestore}
        handleRestore={backup.handleRestore}
      />
    </>
  )
}
