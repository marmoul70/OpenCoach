import {
  KeyRound,
  Link2,
  LoaderCircle,
  RefreshCw,
  UserRound,
} from 'lucide-react'

import {
  ServiceMetric,
  StatusMessage,
} from './parts'

import {
  formatRelativeSyncTime,
} from './utils'

import type {
  IntervalsState,
} from './useIntervalsConnection'


/** Vue connectée : métriques, dernière synchronisation et bouton Synchroniser. */
export function IntervalsDashboard({
  state,
}: {
  state: IntervalsState
}) {
  const {
    connection,
    saving,
    testing,
    syncing,
    message,
    handleSync,
    connected,
  } = state

  return (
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
  )
}
