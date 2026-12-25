import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  useToast,
} from '../../../components/ui/ToastProvider'

import {
  createBackup,
  deleteBackup,
  fetchBackups,
  fetchBackupStatus,
  restoreBackupFile,
  restoreExistingBackup,
} from '../backupApi'

import type {
  BackupInfo,
  BackupStatus as BackupStatusInfo,
} from '../backupApi'

import {
  getErrorMessage,
} from './utils'
import { isEncryptedBackup } from '../../../core/backup/encryptedBackup'


/**
 * État et actions de la section « Données & sauvegarde » :
 * chargement des archives, création, suppression et restauration.
 */
export function useBackups() {
  const {
    toast,
  } = useToast()

  const [
    backups,
    setBackups,
  ] = useState<
    BackupInfo[]
  >([])

  const [
    status,
    setStatus,
  ] = useState<
    BackupStatusInfo
  >({
    status: 'unknown',
  })

  const [
    loading,
    setLoading,
  ] = useState(true)

  const [
    creating,
    setCreating,
  ] = useState(false)

  const [
    deleting,
    setDeleting,
  ] = useState<
    string | null
  >(null)

  const [
    restoreOpen,
    setRestoreOpen,
  ] = useState(false)

  const [
    restoreFilename,
    setRestoreFilename,
  ] = useState<
    string | null
  >(null)

  const [
    restoreFile,
    setRestoreFile,
  ] = useState<
    File | null
  >(null)

  const [
    restorePassphrase,
    setRestorePassphrase,
  ] = useState('')

  const [
    restoring,
    setRestoring,
  ] = useState(false)

  const [
    error,
    setError,
  ] = useState<
    string | null
  >(null)


  const loadData =
    useCallback(
      async () => {
        try {
          setError(null)

          const [
            backupResult,
            statusResult,
          ] = await Promise.all([
            fetchBackups(),
            fetchBackupStatus(),
          ])

          setBackups(
            backupResult,
          )

          setStatus(
            statusResult,
          )
        } catch (reason) {
          setError(
            getErrorMessage(
              reason,
              (
                'Impossible de charger '
                + 'les sauvegardes.'
              ),
            ),
          )
        } finally {
          setLoading(false)
        }
      },
      [],
    )


  useEffect(() => {
    void loadData()
  }, [
    loadData,
  ])


  async function handleBackup() {
    try {
      setCreating(true)
      setError(null)

      await createBackup()
      await loadData()

      toast({
        type: 'success',

        title:
          'Sauvegarde créée',

        message:
          'La base, les comptes et la configuration '
          + 'OpenCoach ont été sauvegardés dans le ZIP.',
      })
    } catch (reason) {
      const message =
        getErrorMessage(
          reason,
          (
            'Impossible de créer '
            + 'la sauvegarde.'
          ),
        )

      setError(message)

      toast({
        type: 'error',
        title:
          'Sauvegarde impossible',
        message,
      })
    } finally {
      setCreating(false)
    }
  }


  async function handleDelete(
    backup: BackupInfo,
  ) {
    const confirmed =
      window.confirm(
        (
          'Supprimer définitivement '
          + 'cette sauvegarde ?\n\n'
          + backup.filename
        ),
      )

    if (!confirmed) {
      return
    }

    try {
      setDeleting(
        backup.filename,
      )

      await deleteBackup(
        backup.filename,
      )

      await loadData()

      toast({
        type: 'success',
        title:
          'Sauvegarde supprimée',
      })
    } catch (reason) {
      toast({
        type: 'error',

        title:
          'Suppression impossible',

        message:
          getErrorMessage(
            reason,
            (
              'Impossible de supprimer '
              + 'la sauvegarde.'
            ),
          ),
      })
    } finally {
      setDeleting(null)
    }
  }


  function openExistingRestore(
    filename: string,
  ) {
    setRestoreFilename(
      filename,
    )

    setRestoreFile(null)
    setRestorePassphrase('')
    setRestoreOpen(true)
  }


  function openUploadRestore() {
    setRestoreFilename(null)
    setRestoreFile(null)
    setRestorePassphrase('')
    setRestoreOpen(true)
  }


  function closeRestore() {
    if (restoring) {
      return
    }

    setRestoreOpen(false)
    setRestoreFilename(null)
    setRestoreFile(null)
    setRestorePassphrase('')
  }


  async function handleRestore() {
    if (
      !restoreFilename
      && !restoreFile
    ) {
      return
    }

    try {
      setRestoring(true)

      const result =
        restoreFilename
          ? (
              await restoreExistingBackup(
                restoreFilename,
              )
            )
          : (
              await restoreBackupFile(
                restoreFile!,
                isEncryptedBackup(restoreFile) ? restorePassphrase : undefined,
              )
            )

      setRestoreOpen(false)
      setRestoreFilename(null)
      setRestoreFile(null)
    setRestorePassphrase('')

      await loadData()

      toast({
        type: 'success',

        title:
          'Restauration terminée',

        message: (
          'Une sauvegarde de sécurité '
          + 'a été créée avant restauration : '
          + result.safetyBackupFilename
          + (result.planningMessage
            ? '\n\n' + result.planningMessage
            : '')
        ),

        duration: null,

        actionLabel:
          'Recharger',

        onAction: () => {
          window.location.reload()
        },
      })
    } catch (reason) {
      toast({
        type: 'error',

        title:
          'Restauration impossible',

        message:
          getErrorMessage(
            reason,
            (
              'Le backup n’a pas pu '
              + 'être restauré.'
            ),
          ),

        duration: null,
      })
    } finally {
      setRestoring(false)
    }
  }


  return {
    backups,
    status,
    loading,
    creating,
    deleting,
    restoreOpen,
    restoreFilename,
    restoreFile,
    setRestoreFile,
    restorePassphrase,
    setRestorePassphrase,
    restoring,
    error,
    latest: backups[0],
    handleBackup,
    handleDelete,
    openExistingRestore,
    openUploadRestore,
    closeRestore,
    handleRestore,
  }
}


export type BackupsState =
  ReturnType<typeof useBackups>
