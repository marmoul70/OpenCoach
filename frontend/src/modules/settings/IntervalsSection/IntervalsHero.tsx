import {
  Activity,
  Pencil,
} from 'lucide-react'

import {
  ConnectionStatus,
} from './parts'

import type {
  IntervalsState,
} from './useIntervalsConnection'


/** En-tête du service : statut de connexion et bouton Configuration. */
export function IntervalsHero({
  state,
}: {
  state: IntervalsState
}) {
  const {
    editing,
    setEditing,
    connected,
  } = state

  return (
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
  )
}
