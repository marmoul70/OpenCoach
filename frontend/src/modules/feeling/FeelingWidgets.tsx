
import {
  useEffect,
  useState,
} from 'react'

import {
  fetchTodayCheckIn,
  saveDailyCheckIn,
  type DailyCheckInState,
  type PainLocation,
} from '../../core/checkin'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import {
  DailyDecisionModal,
  type FeelingSessionAction,
} from './DailyDecisionModal'

import {
  EnergyWidget,
  CoachActionCard,
} from './FeelingWidgets/parts'

import {
  PainWidget,
} from './FeelingWidgets/PainWidget'

import {
  IllnessWidget,
} from './FeelingWidgets/IllnessWidget'

import {
  AvailabilityWidget,
} from './FeelingWidgets/AvailabilityWidget'


export function FeelingWidgets() {
  const {
    toast,
  } = useToast()

  const [
    state,
    setState,
  ] = useState<DailyCheckInState | null>(
    null,
  )

  const [
    loading,
    setLoading,
  ] = useState(
    true,
  )


  const [
    decisionModalOpen,
    setDecisionModalOpen,
  ] = useState(
    false,
  )

  const [
    decisionAction,
    setDecisionAction,
  ] = useState<FeelingSessionAction | null>(
    null,
  )


  useEffect(() => {
    let cancelled =
      false

    async function load() {
      try {
        const result =
          await fetchTodayCheckIn()

        if (
          cancelled
        ) {
          return
        }

        setState(
          result,
        )
      } catch (reason) {
        toast({
          type: 'error',
          title: 'Ressenti',
          message:
            reason instanceof Error
              ? reason.message
              : (
                  'Impossible de charger '
                  + 'le ressenti du jour.'
                ),
        })
      } finally {
        if (!cancelled) {
          setLoading(
            false,
          )
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [
    toast,
  ])


  async function refreshState() {
    const result =
      await fetchTodayCheckIn()

    setState(
      result,
    )
  }


  async function persist(
    changes: Partial<{
      energy: number
      comfort: number
      illness: boolean
      unavailable: boolean
      painLocations: PainLocation[]
      note: string | null
    }>,
  ): Promise<DailyCheckInState> {
    const current =
      state?.checkin

    const payload = {
      energy_rating:
        changes.energy
        ?? current?.energy_rating
        ?? 5,

      pain_wellness_rating:
        changes.comfort
        ?? current?.pain_wellness_rating
        ?? 5,

      illness:
        changes.illness
        ?? current?.illness
        ?? false,

      unavailable:
        changes.unavailable
        ?? current?.unavailable
        ?? false,

      pain_locations:
        changes.painLocations
        ?? current?.pain_locations
        ?? [],

      note:
        changes.note
        !== undefined
          ? changes.note
          : current?.note
            ?? null,
    }

    const result =
      await saveDailyCheckIn(
        payload,
      )

    setState(
      result,
    )

    return result
  }


  if (loading) {
    return (
      <div
        className="
          flex
          min-h-64
          items-center
          justify-center
        "
      >
        <span
          className="
            h-5
            w-5
            animate-spin
            rounded-full
            border-2
            border-emerald-500/20
            border-t-emerald-500
          "
        />
      </div>
    )
  }


  return (
    <div className="space-y-4">
      <section>
        <div
          className="
            mb-3
            flex
            items-end
            justify-between
            gap-3
          "
        >
          <div>
            <p
              className="
                text-[9px]
                font-bold
                uppercase
                tracking-[0.10em]
                text-slate-400
                dark:text-slate-500
              "
            >
              Check-in
            </p>

            <h2
              className="
                mt-0.5
                text-[15px]
                font-semibold
                tracking-[-0.02em]
                text-slate-800
                dark:text-slate-200
              "
            >
              Ton état aujourd’hui
            </h2>
          </div>

          <span
            className="
              text-[9px]
              font-medium
              text-emerald-600
              dark:text-emerald-400
            "
          >
            Sauvegarde auto
          </span>
        </div>


        <div
          className="
            grid
            gap-3
            md:grid-cols-2
          "
        >
          <EnergyWidget
            value={
              state?.checkin.energy_rating
              ?? 5
            }
            onSave={async (value) => {
              await persist({
                energy:
                  value,
              })
            }}
          />

          <PainWidget
            value={
              state
                ?.checkin
                .pain_wellness_rating
              ?? 5
            }
            locations={
              state
                ?.checkin
                .pain_locations
              ?? []
            }
            onSave={async (
              value,
              locations,
            ) => {
              await persist({
                comfort:
                  value,
                painLocations:
                  locations,
              })
            }}
          />

          <IllnessWidget
            value={
              state?.checkin.illness
              ?? false
            }
            onSave={async (value) => {
              await persist({
                illness:
                  value,
              })
            }}
          />

          <AvailabilityWidget
            value={
              state?.checkin.unavailable
              ?? false
            }
            reason={
              state?.checkin.note
              ?? ''
            }
            onSave={async (
              value,
              reason,
            ) => {
              await persist({
                unavailable:
                  value,
                note:
                  reason.trim()
                    ? reason.trim()
                    : null,
              })
            }}
          />
        </div>
      </section>

      {state
        && (
          state.adaptation
            ?.awaiting_athlete_decision
          || (
            state.checkin
              .pain_wellness_rating
            <= 3
          )
        )
        && (
          <CoachActionCard
            state={state}
            forcePainAdaptation={
              !state.adaptation
                ?.awaiting_athlete_decision
              && (
                state.checkin
                  .pain_wellness_rating
                <= 3
              )
            }
            onOpen={(action) => {
              setDecisionAction(action)
              setDecisionModalOpen(true)
            }}
          />
        )}


      <DailyDecisionModal
        open={decisionModalOpen}
        initialAction={decisionAction}
        state={state}
        onClose={() => {
          setDecisionModalOpen(false)
          setDecisionAction(null)
        }}
        onStateChanged={
          refreshState
        }
      />

    </div>
  )
}
