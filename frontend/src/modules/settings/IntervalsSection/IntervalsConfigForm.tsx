import {
  KeyRound,
  Info,
  LoaderCircle,
  UserRound,
} from 'lucide-react'

import {
  ConnectionField,
  ModernToggle,
  StatusMessage,
} from './parts'

import type {
  IntervalsState,
} from './useIntervalsConnection'


/** Formulaire de configuration : identifiants, cookie, activation, test et enregistrement. */
export function IntervalsConfigForm({
  state,
}: {
  state: IntervalsState
}) {
  const {
    connection,
    athleteId,
    setAthleteId,
    apiKey,
    setApiKey,
    webCookie,
    setWebCookie,
    enabled,
    setEnabled,
    saving,
    testing,
    syncing,
    connectionTested,
    setConnectionTested,
    error,
    message,
    setMessage,
    handleTest,
    handleSave,
    handleCancel,
  } = state

  return (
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
  )
}
