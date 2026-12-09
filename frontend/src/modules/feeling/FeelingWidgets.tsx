import { StopSuggestion } from './ReturnToTraining/StopSuggestion'
import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'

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

import {
  CheckInHistoryCard,
  CheckInStatusCard,
} from './FeelingWidgets/CheckInSummary'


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
        <LoadingBar />
      </div>
    )
  }


  return (
    <div className="space-y-4">
      <CheckInStatusCard state={state} />

      <section aria-label="Ton état aujourd’hui">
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

          <StopSuggestion
            illness={state?.checkin.illness ?? false}
            painRating={state?.checkin.pain_wellness_rating ?? 5}
            painLocations={state?.checkin.pain_locations ?? []}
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


      <CheckInHistoryCard reloadKey={state} />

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
