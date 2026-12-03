import {
  Activity,
  KeyRound,
  Info,
  Link2,
  LoaderCircle,
  Pencil,
  RefreshCw,
  UserRound,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import {
  fetchInitialSyncStatus,
  fetchIntervalsConnection,
  saveIntervalsConnection,
  startInitialSync,
  syncIntervals,
  testIntervalsConnection,
  testSavedIntervalsConnection,
  type IntervalsConnection,
} from '../../core/integrations'

import {
  ConnectionStatus,
  ServiceMetric,
  ConnectionField,
  ModernToggle,
  StatusMessage,
} from './IntervalsSection/parts'

import {
  formatRelativeSyncTime,
  getErrorMessage,
} from './IntervalsSection/utils'


export function IntervalsSection() {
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


  if (loading) {
    return (
      <div
        className="
          flex
          min-h-[180px]
          items-center
          justify-center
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
            flex
            items-center
            gap-2
            text-[10.5px]
            text-[var(--oc-muted-soft)]
          "
        >
          <LoaderCircle
            className="
              h-4
              w-4
              animate-spin
              text-emerald-500
            "
          />

          Chargement d’Intervals.icu…
        </div>
      </div>
    )
  }


  const connected =
    connection?.configured
    === true
    && connection.enabled


  return (
    <div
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

      {/* SERVICE HERO */}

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
              <Activity
                className="
                  h-[18px]
                  w-[18px]
                "
              />
            </div>

            <div className="min-w-0">
              <div
                className="
                  flex
                  items-center
                  gap-2
                "
              >
                <h3
                  className="
                    text-[15px]
                    font-bold
                    tracking-[-0.02em]
                    text-[var(--oc-text)]
                    dark:text-white
                  "
                >
                  Intervals.icu
                </h3>

                <ConnectionStatus
                  connected={
                    connected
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
                Activités, récupération
                et charge d'entraînement.
              </p>
            </div>
          </div>


          {!editing && (
            <button
              type="button"
              onClick={() =>
                setEditing(true)
              }
              className="
                flex
                h-8
                shrink-0
                items-center
                gap-1.5
                rounded-[8px]
                border
                border-[var(--oc-border)]
                px-2.5
                text-[10px]
                font-semibold
                text-[var(--oc-muted)]
                transition
                hover:bg-[var(--oc-surface-muted)]
                hover:text-[var(--oc-text)]
                dark:border-white/[0.065]
                dark:text-[var(--oc-muted-soft)]
                dark:hover:bg-[var(--oc-surface-hover)]
                dark:hover:text-white
              "
            >
              <Pencil
                className="
                  h-3
                  w-3
                "
              />

              <span className="hidden sm:inline">
                Configuration
              </span>
            </button>
          )}
        </div>
      </div>


      {editing ? (

        /* CONFIGURATION */

        <div
          className="
            border-t
            border-[var(--oc-border)]
            px-4
            py-4
            dark:border-white/[0.06]
          "
        >
          <div
            className="
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <ConnectionField
              icon={UserRound}
              label="Athlete ID"
              value={athleteId}
              placeholder="i123456"
              onChange={value => {
                setAthleteId(value)
                setConnectionTested(false)
                setMessage(null)
              }}
            />

            <ConnectionField
              icon={KeyRound}
              label="API Key"
              value={apiKey}
              type="password"
              placeholder={
                connection
                  ?.api_key_configured
                  ? 'Clé déjà configurée'
                  : 'Votre clé API'
              }
              onChange={value => {
                setApiKey(value)
                setConnectionTested(false)
                setMessage(null)
              }}
            />

            <ConnectionField
              icon={KeyRound}
              label="Cookie de session partenaire"
              value={webCookie}
              type="password"
              showVisibilityToggle
              placeholder={
                connection?.web_cookie_configured
                  ? 'Cookie déjà configuré'
                  : 'Cookie de session Intervals.icu'
              }
              onChange={value => {
                setWebCookie(value)
                setConnectionTested(false)
                setMessage(null)
              }}
            />

            <div className="sm:col-span-2 -mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px]">
              {connection?.web_cookie_configured ? (
                <>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Cookie enregistré
                  </span>
                  {connection.web_cookie_hint && (
                    <span className="text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]">
                      · Terminaison : <code className="font-semibold tracking-[0.12em]">••••{connection.web_cookie_hint}</code>
                    </span>
                  )}
                  {webCookie.trim() && (
                    <span className="text-amber-700 dark:text-amber-400">
                      · Un nouveau cookie remplacera celui-ci après enregistrement.
                    </span>
                  )}
                </>
              ) : webCookie.trim() ? (
                <span className="text-amber-700 dark:text-amber-400">Nouveau cookie saisi — pas encore enregistré.</span>
              ) : (
                <span className="text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]">Aucun cookie enregistré.</span>
              )}
            </div>

            <div
              className="
                flex
                items-start
                gap-2.5
                rounded-[9px]
                border
                border-sky-500/15
                bg-sky-500/[0.045]
                px-3
                py-3
                sm:col-span-2
                dark:border-sky-400/15
                dark:bg-sky-400/[0.045]
              "
            >
              <Info
                className="
                  mt-0.5
                  h-4
                  w-4
                  shrink-0
                  text-sky-600
                  dark:text-sky-400
                "
              />

              <div className="min-w-0">
                <p
                  className="
                    text-[10px]
                    font-semibold
                    text-[var(--oc-text-secondary)]
                    dark:text-[var(--oc-text-secondary)]
                  "
                >
                  Où récupérer le cookie ?
                </p>

                <ol
                  className="
                    mt-1.5
                    list-decimal
                    space-y-1
                    pl-3.5
                    text-[9px]
                    leading-relaxed
                    text-[var(--oc-muted-soft)]
                    dark:text-[var(--oc-muted)]
                  "
                >
                  <li>Connecte-toi à Intervals.icu dans ton navigateur.</li>
                  <li>Ouvre les outils de développement du navigateur, puis l’onglet <strong>Sources</strong>.</li>
                  <li>Dans les fichiers JavaScript chargés par Intervals.icu, repère le <code>console.log</code> qui affiche les cookies.</li>
                  <li>Copie uniquement la valeur du cookie de session attendue par la requête partenaire, puis colle-la dans le champ ci-dessus.</li>
                </ol>

                <p
                  className="
                    mt-2
                    text-[9px]
                    font-medium
                    text-amber-700
                    dark:text-amber-400
                  "
                >
                  Attention : ce cookie donne accès à ta session Intervals.icu. Ne le partage jamais, ne le publie pas et ne l’ajoute jamais à un dépôt Git. OpenCoach le stocke chiffré pour ton profil.
                </p>
              </div>
            </div>
          </div>


          <p
            className="mt-2 text-[9px] text-[var(--oc-muted-soft)] dark:text-[var(--oc-muted)]"
          >
            Le cookie est stocké chiffré pour ce profil. Il sert à déclencher la synchronisation des fournisseurs connectés (ex. Suunto) avant la collecte santé matinale. Il n'est jamais renvoyé au navigateur.
          </p>

          {connection
            ?.api_key_configured
            && (
              <p
                className="
                  mt-2
                  text-[9px]
                  text-[var(--oc-muted-soft)]
                  dark:text-[var(--oc-muted)]
                "
              >
                Laisse la clé vide pour
                conserver la clé actuelle.
              </p>
            )}


          <div
            className="
              mt-3
              flex
              items-center
              justify-between
              gap-4
              rounded-[10px]
              bg-[var(--oc-surface-muted)]
              px-3
              py-2.5
              dark:bg-[var(--oc-surface-muted)]
            "
          >
            <div>
              <p
                className="
                  text-[10.5px]
                  font-semibold
                  text-[var(--oc-text-secondary)]
                  dark:text-[var(--oc-text-secondary)]
                "
              >
                Intégration active
              </p>

              <p
                className="
                  mt-0.5
                  text-[9px]
                  text-[var(--oc-muted-soft)]
                "
              >
                Autorise OpenCoach à
                utiliser cette connexion.
              </p>
            </div>

            <ModernToggle
              checked={enabled}
              onChange={setEnabled}
            />
          </div>


          {error && (
            <StatusMessage
              error
              message={error}
            />
          )}

          {message && (
            <StatusMessage
              message={message}
            />
          )}


          <div
            className="
              mt-4
              flex
              flex-wrap
              items-center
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
              onClick={handleCancel}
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
                testing
                || saving
                || syncing
              }
              onClick={() =>
                void handleTest()
              }
              className="
                flex
                h-8
                items-center
                gap-1.5
                rounded-[8px]
                border
                border-[var(--oc-border)]
                px-3
                text-[10px]
                font-semibold
                text-[var(--oc-text-secondary)]
                transition
                hover:bg-[var(--oc-surface-muted)]
                disabled:opacity-40
                dark:border-white/[0.07]
                dark:text-[var(--oc-text-secondary)]
                dark:hover:bg-[var(--oc-surface-hover)]
              "
            >
              {testing && (
                <LoaderCircle
                  className="
                    h-3
                    w-3
                    animate-spin
                  "
                />
              )}

              Tester
            </button>

            <button
              type="button"
              disabled={
                saving
                || testing
                || syncing
                || !connectionTested
              }
              onClick={() =>
                void handleSave()
              }
              className="
                flex
                h-8
                items-center
                gap-1.5
                rounded-[8px]
                bg-emerald-600
                px-3
                text-[10px]
                font-semibold
                text-white
                transition
                hover:bg-emerald-700
                disabled:cursor-not-allowed
                disabled:bg-[var(--oc-surface-muted)]
                disabled:text-[var(--oc-muted-soft)]
                dark:disabled:bg-[var(--oc-surface-muted)]
                dark:disabled:text-[var(--oc-text-secondary)]
              "
            >
              {saving && (
                <LoaderCircle
                  className="
                    h-3
                    w-3
                    animate-spin
                  "
                />
              )}

              Enregistrer
            </button>
          </div>


          {!connectionTested
            && apiKey.trim()
            && (
              <p
                className="
                  mt-2
                  text-right
                  text-[9px]
                  text-[var(--oc-muted-soft)]
                "
              >
                Teste la connexion avant
                l'enregistrement.
              </p>
            )}
        </div>

      ) : (

        /* SERVICE DASHBOARD */

        <>
          <div
            className="
              grid
              grid-cols-2
              border-t
              border-[var(--oc-border)]
              dark:border-white/[0.06]
              sm:grid-cols-3
            "
          >
            <ServiceMetric
              label="Athlete ID"
              value={
                connection
                  ?.athlete_id
                || '—'
              }
              icon={UserRound}
            />

            <ServiceMetric
              label="Clé API"
              value={
                connection
                  ?.api_key_configured
                  ? 'Configurée'
                  : 'Absente'
              }
              icon={KeyRound}
            />

            <ServiceMetric
              label="État"
              value={
                connected
                  ? 'Actif'
                  : (
                      connection
                        ?.configured
                        ? 'Désactivé'
                        : 'Non configuré'
                    )
              }
              icon={Link2}
              className="
                col-span-2
                border-t
                border-[var(--oc-border)]
                dark:border-white/[0.06]
                sm:col-span-1
                sm:border-t-0
              "
            />
          </div>


          <div
            className="
              flex
              flex-col
              gap-3
              border-t
              border-[var(--oc-border)]
              bg-[var(--oc-surface-muted)]
              px-4
              py-3
              dark:border-white/[0.06]
              dark:bg-[var(--oc-surface-muted)]
              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >
            <div>
              <p
                className="
                  text-[9px]
                  font-semibold
                  uppercase
                  tracking-[0.08em]
                  text-[var(--oc-muted-soft)]
                  dark:text-[var(--oc-muted)]
                "
              >
                Dernière synchronisation
              </p>

              <p
                className="
                  mt-1
                  text-[11px]
                  font-semibold
                  text-[var(--oc-text-secondary)]
                  dark:text-[var(--oc-text-secondary)]
                "
              >
                {
                  connection
                    ?.last_synced_at
                    ? (
                        formatRelativeSyncTime(
                          connection
                            .last_synced_at,
                        )
                      )
                    : (
                        'Aucune synchronisation'
                      )
                }
              </p>
            </div>


            <button
              type="button"
              onClick={() =>
                void handleSync()
              }
              disabled={
                syncing
                || saving
                || testing
                || !connected
              }
              className="
                flex
                h-8
                items-center
                justify-center
                gap-1.5
                rounded-[8px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-surface)]
                px-3
                text-[10px]
                font-semibold
                text-[var(--oc-text-secondary)]
                transition
                hover:border-emerald-500/20
                hover:text-emerald-700
                disabled:cursor-not-allowed
                disabled:opacity-40
                dark:border-white/[0.07]
                dark:bg-[var(--oc-surface-muted)]
                dark:text-[var(--oc-text-secondary)]
              "
            >
              {
                syncing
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
                      <RefreshCw
                        className="
                          h-3
                          w-3
                        "
                      />
                    )
              }

              {
                syncing
                  ? 'Synchronisation…'
                  : 'Synchroniser'
              }
            </button>
          </div>


          {message && (
            <div className="px-4 pb-3">
              <StatusMessage
                message={message}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
