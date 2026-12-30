import {
  Star,
} from 'lucide-react'

import {
  type TrainingActivityCandidate,
  type TrainingEquipmentProposal,
} from '../../../core/training/api'

import type {
  TrainingSession,
} from '../types'

import {
  isFutureTrainingSession,
} from './utils'

import {
  ActivityRow,
} from './ActivityRow'


interface ActivitySectionProps {
  session:
    TrainingSession

  activities:
    TrainingActivityCandidate[]

  loading: boolean

  error:
    string | null

  selectedActivityId:
    string | null

  validating: boolean

  equipmentProposal:
    TrainingEquipmentProposal | null

  loadingEquipmentProposal:
    boolean

  equipmentProposalError:
    string | null

  selectedShoeId:
    string | null

  onShoeSelect: (
    shoeId: string | null,
  ) => void

  validationError:
    string | null

  onActivitySelect: (
    activityId: string,
  ) => void

  onValidate: () => void
}


export function ActivitySection({
  session,
  activities,
  loading,
  error,
  selectedActivityId,
  validating,
  equipmentProposal,
  loadingEquipmentProposal,
  equipmentProposalError,
  selectedShoeId,
  onShoeSelect,
  validationError,
  onActivitySelect,
  onValidate,
}: ActivitySectionProps) {
  // Faite sans sortie (renfo guidé, séance à la carte) : la sortie de la montre se choisit encore.
  const completed =
    session.status === 'completed'
    && session.activityId != null

  const futureSession =
    isFutureTrainingSession(
      session.date,
    )


  if (futureSession) {
    return (
      <div
        className="
          flex
          items-center
          justify-between
          gap-3
          py-1
        "
      >
        <div>
          <p
            className="
              text-[13px]
              font-medium
              text-[var(--oc-text-secondary)]
             
            "
          >
            Association disponible
            le jour de la séance.
          </p>
        </div>

        <span
          className="
            shrink-0
            rounded-full
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface-muted)]
            px-2
            py-0.5
            text-[13px]
            font-semibold
            text-[var(--oc-muted)]
           
           
           
          "
        >
          À venir
        </span>
      </div>
    )
  }


  return (
    <div
      className="
        space-y-2.5
      "
    >
      {loading && (
        <div
          className="
            flex
            items-center
            gap-2
            py-2
          "
        >
          <span
            className="
              size-4
              shrink-0
              animate-spin
              rounded-full
              border-2
              border-[var(--oc-border)]
              border-t-[var(--oc-accent)]
             
              dark:border-t-[var(--oc-accent)]
            "
            aria-hidden="true"
          />

          <span
            className="
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            Recherche des activités…
          </span>
        </div>
      )}


      {!loading && error && (
        <div
          className="
            rounded-[10px]
            border
            border-rose-500/20
            bg-rose-500/[0.05]
            px-3
            py-2.5
            text-[13px]
            text-rose-600
            dark:border-rose-400/20
            dark:bg-rose-400/[0.05]
            dark:text-rose-400
          "
        >
          {error}
        </div>
      )}


      {!loading
        && !error
        && activities.length === 0 && (
          <div
            className="
              py-1
            "
          >
            <p
              className="
                text-[13px]
                font-medium
                text-[var(--oc-text-secondary)]
               
              "
            >
              Aucune activité détectée
            </p>

            <p
              className="
                mt-1
                text-[13px]
                leading-4
                text-[var(--oc-muted)]
               
              "
            >
              Une prochaine synchronisation
              Intervals.icu peut faire
              apparaître l&apos;activité.
            </p>
          </div>
        )}


      {!loading
        && !error
        && activities.length > 0 && (
          <div className="space-y-2">
            {activities.map(
              (activity) => (
                <ActivityRow
                  key={
                    activity.id
                  }
                  activity={
                    activity
                  }
                  selected={
                    selectedActivityId
                    === activity.id
                  }
                  disabled={
                    completed
                    || validating
                  }
                  onClick={() =>
                    onActivitySelect(
                      activity.id,
                    )
                  }
                />
              ),
            )}
          </div>
        )}


      {selectedActivityId
        && loadingEquipmentProposal && (
          <div
            className="
              flex
              items-center
              gap-2
              rounded-[10px]
              border
              border-[var(--oc-border)]/70
              bg-[var(--oc-surface-muted)]
              px-3
              py-2.5
             
             
            "
          >
            <span
              className="
                size-3.5
                shrink-0
                animate-spin
                rounded-full
                border-2
                border-[var(--oc-border)]
                border-t-[var(--oc-accent)]
               
                dark:border-t-[var(--oc-accent)]
              "
              aria-hidden="true"
            />

            <span
              className="
                text-[13px]
                text-[var(--oc-muted)]
               
              "
            >
              Sélection de la paire…
            </span>
          </div>
        )}

      {selectedActivityId
        && equipmentProposalError && (
          <div
            className="
              rounded-[10px]
              border
              border-amber-500/20
              bg-amber-500/[0.05]
              px-3
              py-2.5
              text-[13px]
              text-amber-700
              dark:border-amber-400/20
              dark:bg-amber-400/[0.05]
              dark:text-amber-300
            "
          >
            {equipmentProposalError}
          </div>
        )}

      {selectedActivityId
        && equipmentProposal
        && (
          equipmentProposal.activityCategory
          === 'trail_running'
          || equipmentProposal.activityCategory
          === 'road_running'
        )
        && (
          <div
            className="
              rounded-[10px]
              border
              border-[var(--oc-border)]/80
              bg-[var(--oc-surface-muted)]
              px-3
              py-2.5
             
             
            "
          >
            <div
              className="
                mb-2
                flex
                items-center
                justify-between
                gap-2
              "
            >
              <div>
                <p
                  className="
                    text-[13px]
                    font-semibold
                    text-[var(--oc-text-secondary)]
                   
                  "
                >
                  Chaussures
                </p>

                <p
                  className="
                    mt-0.5
                    text-[13px]
                    text-[var(--oc-muted)]
                   
                  "
                >
                  Paire proposée par OpenCoach
                </p>
              </div>

              {selectedShoeId
                === equipmentProposal.selectedShoeId
                && selectedShoeId && (
                  <span
                    className="
                      inline-flex
                      items-center
                      gap-1
                      rounded-full
                      bg-amber-500/10
                      px-2
                      py-1
                      text-[13px]
                      font-semibold
                      text-amber-700
                      dark:text-amber-300
                    "
                  >
                    <Star
                      className="size-3"
                      aria-hidden="true"
                    />
                    Recommandée
                  </span>
                )}
            </div>

            {equipmentProposal.shoes.length > 0 ? (
              <select
                value={
                  selectedShoeId
                  ?? ''
                }
                disabled={
                  validating
                  || completed
                }
                onChange={(event) => {
                  onShoeSelect(
                    event.target.value
                    || null,
                  )
                }}
                className="
                  min-h-9
                  w-full
                  rounded-[9px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface)]
                  px-2.5
                  text-[13px]
                  font-medium
                  text-[var(--oc-text-secondary)]
                  outline-none
                  transition
                  focus:border-[var(--oc-accent)]/30
                  focus:ring-2
                  focus:ring-[var(--oc-accent)]/20
                  disabled:opacity-60
                 
                 
                 
                "
              >
                {!selectedShoeId && (
                  <option value="">
                    Choisir une paire
                  </option>
                )}

                {equipmentProposal.shoes.map(
                  shoe => (
                    <option
                      key={shoe.id}
                      value={shoe.id}
                    >
                      {[
                        shoe.preferred
                          ? '★'
                          : null,
                        shoe.brand,
                        shoe.model,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    </option>
                  ),
                )}
              </select>
            ) : (
              <p
                className="
                  text-[13px]
                  leading-4
                  text-[var(--oc-muted)]
                 
                "
              >
                Aucune paire active compatible.
                Ajoute ou active une paire dans
                Matériel.
              </p>
            )}
          </div>
        )}

      {validationError && (
        <div
          className="
            rounded-[10px]
            border
            border-rose-500/20
            bg-rose-500/[0.05]
            px-3
            py-2.5
            text-[13px]
            text-rose-600
            dark:border-rose-400/20
            dark:bg-rose-400/[0.05]
            dark:text-rose-400
          "
        >
          {validationError}
        </div>
      )}


      {!completed
        && activities.length > 0 && (
          <div
            className="
              flex
              justify-end
              pt-1
            "
          >
            <button
              type="button"
              className="
                workout-activity-validate-button
                inline-flex
                min-h-9
                items-center
                justify-center
                gap-2
                rounded-[9px]
                bg-[var(--oc-accent-solid)]
                px-3
                py-1.5
                text-[13px]
                font-semibold
                text-white
                transition
                hover:bg-[var(--oc-accent-solid-hover)]
                disabled:pointer-events-none
                disabled:opacity-45
               
               
              "
              disabled={
                !selectedActivityId
                || validating
              }
              onClick={
                onValidate
              }
            >
              {validating && (
                <span
                  className="
                    size-3.5
                    shrink-0
                    animate-spin
                    rounded-full
                    border-2
                    border-white/35
                    border-t-white
                  "
                  aria-hidden="true"
                />
              )}

              Valider la séance
            </button>
          </div>
        )}
    </div>
  )
}
