import {
  useEffect,
  useState,
} from 'react'

import {
  useToast,
} from '../../../components/ui/ToastProvider'

import {
  fetchInitialSyncStatus,
  fetchIntervalsConnection,
  saveIntervalsConnection,
  startInitialSync,
  syncIntervals,
  testIntervalsConnection,
  testSavedIntervalsConnection,
} from '../../../core/integrations'

import type {
  IntervalsConnection,
} from '../../../core/integrations'

import {
  getErrorMessage,
} from './utils'


/**
 * État et actions de la connexion Intervals.icu : chargement,
 * test, enregistrement (avec import initial) et synchronisation.
 */
export function useIntervalsConnection() {
  const {
    toast,
    dismissToast,
  } = useToast()

  const [
    connection,
    setConnection,
  ] = useState<
    IntervalsConnection | null
  >(null)

  const [
    athleteId,
    setAthleteId,
  ] = useState('')

  const [
    apiKey,
    setApiKey,
  ] = useState('')

  const [
    webCookie,
    setWebCookie,
  ] = useState('')

  const [
    enabled,
    setEnabled,
  ] = useState(true)

  const [
    editing,
    setEditing,
  ] = useState(false)

  const [
    loading,
    setLoading,
  ] = useState(true)

  const [
    saving,
    setSaving,
  ] = useState(false)

  const [
    testing,
    setTesting,
  ] = useState(false)

  const [
    syncing,
    setSyncing,
  ] = useState(false)

  const [
    connectionTested,
    setConnectionTested,
  ] = useState(false)

  const [
    error,
    setError,
  ] = useState<
    string | null
  >(null)

  const [
    message,
    setMessage,
  ] = useState<
    string | null
  >(null)


  useEffect(() => {
    let mounted = true

    fetchIntervalsConnection()
      .then(result => {
        if (!mounted) {
          return
        }

        setConnection(result)

        setAthleteId(
          result.athlete_id
          ?? '',
        )

        setEnabled(
          result.enabled,
        )
      })
      .catch(
        (reason: unknown) => {
          if (!mounted) {
            return
          }

          setError(
            getErrorMessage(
              reason,
            ),
          )
        },
      )
      .finally(() => {
        if (mounted) {
          setLoading(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [])


  async function handleTest() {
    setTesting(true)
    setError(null)
    setMessage(null)
    setConnectionTested(false)

    try {
      const normalizedAthleteId =
        athleteId.trim()

      const normalizedApiKey =
        apiKey.trim()

      if (
        !normalizedAthleteId
      ) {
        throw new Error(
          "L'identifiant athlète "
          + 'est obligatoire.',
        )
      }

      if (normalizedApiKey) {
        await testIntervalsConnection(
          normalizedAthleteId,
          normalizedApiKey,
          webCookie.trim(),
        )
      } else {
        if (
          !connection
            ?.api_key_configured
        ) {
          throw new Error(
            'Saisissez une clé API '
            + 'pour tester la connexion.',
          )
        }

        await testSavedIntervalsConnection(
          webCookie.trim() || undefined,
        )
      }

      setConnectionTested(true)

      setMessage(
        'Connexion testée avec succès.',
      )
    } catch (reason) {
      setConnectionTested(false)

      setError(
        getErrorMessage(
          reason,
        ),
      )
    } finally {
      setTesting(false)
    }
  }


  async function waitForInitialSync(
    jobId: string,
  ) {
    const startedAt =
      Date.now()

    const timeoutMs =
      15 * 60 * 1000

    while (true) {
      const status =
        await fetchInitialSyncStatus(
          jobId,
        )

      if (
        status.status === 'success'
      ) {
        return status
      }

      if (
        status.status === 'error'
      ) {
        throw new Error(
          status.error
          || (
            'La synchronisation initiale '
            + 'a échoué.'
          ),
        )
      }

      if (
        Date.now() - startedAt
        > timeoutMs
      ) {
        throw new Error(
          'La synchronisation initiale '
          + 'dépasse 15 minutes.',
        )
      }

      await new Promise<void>(
        resolve => {
          window.setTimeout(
            resolve,
            2000,
          )
        },
      )
    }
  }


  async function handleSave() {
    setSaving(true)
    setError(null)
    setMessage(null)

    const requiresInitialSync =
      connection?.last_synced_at == null

    try {
      const result =
        await saveIntervalsConnection({
          athlete_id:
            athleteId.trim(),

          api_key:
            apiKey.trim()
            || null,

          web_cookie:
            webCookie.trim()
            || null,

          enabled,
        })

      setConnection(result)
      setApiKey('')
      setWebCookie('')
      setConnectionTested(false)
      setEditing(false)

      if (
        requiresInitialSync
        && result.enabled
      ) {
        const loadingToastId =
          toast({
            type: 'info',
            title:
              'Chargement des activités',
          message:
            'OpenCoach récupère jusqu’à '
            + '3 mois de données Intervals.icu. '
            + 'Cette première synchronisation '
            + 'peut prendre plusieurs minutes.',
          duration: null,
        })

        setSyncing(true)

        try {
          const job =
            await startInitialSync()

          const syncResult =
            await waitForInitialSync(
              job.job_id,
            )

          const refreshedConnection =
            await fetchIntervalsConnection()

          setConnection(
            refreshedConnection,
          )

          dismissToast(
            loadingToastId,
          )

          toast({
            type: 'success',
            title:
              'Historique chargé',
            message: [
              (
                `${syncResult.synced_activities} `
                + 'activité(s)'
              ),
              (
                `${syncResult.synced_wellness_days} `
                + 'jour(s) Wellness'
              ),
              (
                `${syncResult.days} jours importés`
              ),
            ].join(' · '),
          })
        } catch (reason) {
          dismissToast(
            loadingToastId,
          )

          toast({
            type: 'error',
            title:
              'Import initial incomplet',
            message:
              getErrorMessage(
                reason,
              ),
            duration: null,
          })
        } finally {
          setSyncing(false)
        }

        return
      }

      setMessage(
        'Configuration enregistrée.',
      )

      window.setTimeout(
        () => setMessage(null),
        2000,
      )
    } catch (reason) {
      setError(
        getErrorMessage(
          reason,
        ),
      )
    } finally {
      setSaving(false)
    }
  }


  async function handleSync() {
    if (
      !connection?.configured
      || !connection.enabled
    ) {
      return
    }

    setSyncing(true)

    try {
      const result =
        await syncIntervals(7)

      setConnection(
        current => {
          if (!current) {
            return current
          }

          return {
            ...current,

            last_synced_at:
              result.synced_at,
          }
        },
      )

      toast({
        type: 'info',
        title:
          'Synchronisation terminée',

        message: [
          (
            `${result.synced_activities} `
            + 'activité(s)'
          ),
          (
            `${result.synced_wellness_days} `
            + 'jour(s) Wellness'
          ),
        ].join(' · '),
      })
    } catch (reason) {
      toast({
        type: 'error',

        title:
          'Échec de la synchronisation',

        message:
          getErrorMessage(
            reason,
          ),

        duration: null,
      })
    } finally {
      setSyncing(false)
    }
  }


  function handleCancel() {
    setAthleteId(
      connection?.athlete_id
      ?? '',
    )

    setEnabled(
      connection?.enabled
      ?? true,
    )

    setApiKey('')
    setWebCookie('')
    setError(null)
    setMessage(null)
    setConnectionTested(false)
    setEditing(false)
  }


  const connected =
    connection?.configured
    === true
    && connection.enabled

  return {
    connection,
    setConnection,
    athleteId,
    setAthleteId,
    apiKey,
    setApiKey,
    webCookie,
    setWebCookie,
    enabled,
    setEnabled,
    editing,
    setEditing,
    loading,
    saving,
    testing,
    syncing,
    connectionTested,
    setConnectionTested,
    error,
    setError,
    message,
    setMessage,
    handleTest,
    handleSave,
    handleSync,
    handleCancel,
    connected,
  }
}


export type IntervalsState =
  ReturnType<typeof useIntervalsConnection>
