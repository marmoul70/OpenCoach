import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
} from 'lucide-react'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  fetchTrainingStats,
} from '../../core/training/api'

import {
  AddTrainingSessionModal,
} from './AddTrainingSessionModal'

import {
  TrainingDetails,
} from './TrainingDetails'


import {
  PlanDayList,
} from './plan/PlanDayList'

import {
  PlanHeader,
} from './plan/PlanHeader'

import {
  dayLoad,
  weekTotals,
} from './plan/weekLoad'

import {
  WeeklyVolumeBanner,
} from './WeeklyVolumeBanner'

import {
  RaceReadinessLine,
} from './RaceReadinessLine'

import {
  WeekOutlookCard,
} from './WeekOutlookCard'
import {
  fetchCoachTrajectory,
} from './trajectoryApi'

import type {
  CoachTrajectory,
  CoachTrajectoryWeek,
} from './trajectoryApi'
import {
  fetchTrainingWeeklyPlan,
} from './weeklyPlanApi'

import type {
  TrainingWeeklyPlan,
} from './weeklyPlanApi'

import {
  formatLocalDate,
  getWeekSessions,
} from './trainingWeekCalendar'

import {
  formatWeekType,
  formatTrainingPhase,
  formatTrainingWeekRange,
  humanizeWeeklyTrainingStatus,
} from './trainingWeekPresentation'

import {
  useCoachToday,
} from '../coach/useCoachToday'

import {
  useTrainingSessions,
} from './trainingStore'

import type {
  TrainingStats,
} from './types'



import {
  getPendingPhysiologicalTests,
} from '../physiological-tests'

import type {
  PhysiologicalTestProposal,
} from '../physiological-tests'


export function TrainingWeek() {

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'auto',
    })
  }, [])

  const [
    physiologicalTestProposals,
    setPhysiologicalTestProposals,
  ] = useState<
    PhysiologicalTestProposal[]
  >([])

  useEffect(() => {
    let cancelled = false

    async function loadPhysiologicalTests() {
      try {
        const proposals =
          await getPendingPhysiologicalTests()

        if (!cancelled) {
          setPhysiologicalTestProposals(
            proposals,
          )
        }
      } catch {
        if (!cancelled) {
          setPhysiologicalTestProposals(
            [],
          )
        }
      }
    }

    void loadPhysiologicalTests()

    function handleTrainingChanged() {
      void loadPhysiologicalTests()
    }

    window.addEventListener(
      'opencoach:training-changed',
      handleTrainingChanged,
    )

    return () => {
      cancelled = true

      window.removeEventListener(
        'opencoach:training-changed',
        handleTrainingChanged,
      )
    }
  }, [])

  const {
    coach,
  } = useCoachToday()

  const {
    sessions,
    updateSessionStatus,
    moveSession,
    validateSession,
    weekStart,
    weekEnd,
    goToPreviousWeek,
    goToNextWeek,
    goToCurrentWeek,
    goToDate,
    refreshSessions,
  } = useTrainingSessions()

  const [
    displayedWeeklyPlan,
    setDisplayedWeeklyPlan,
  ] = useState<
    TrainingWeeklyPlan | null
  >(null)

  useEffect(() => {
    let cancelled = false

    async function loadWeeklyPlan() {
      try {
        const plan =
          await fetchTrainingWeeklyPlan(
            weekStart,
          )

        if (!cancelled) {
          setDisplayedWeeklyPlan(
            plan,
          )
        }
      } catch {
        if (!cancelled) {
          setDisplayedWeeklyPlan(
            null,
          )
        }
      }
    }

    void loadWeeklyPlan()

    return () => {
      cancelled = true
    }
  }, [
    weekStart,
  ])


  const [
    trajectory,
    setTrajectory,
  ] = useState<CoachTrajectory | null>(
    null,
  )


  useEffect(() => {
    let cancelled = false

    async function loadTrajectory() {
      try {
        const result =
          await fetchCoachTrajectory()

        if (!cancelled) {
          setTrajectory(
            result,
          )
        }
      } catch {
        if (!cancelled) {
          setTrajectory(
            null,
          )
        }
      }
    }

    void loadTrajectory()

    return () => {
      cancelled = true
    }
  }, [])


  const [
    selectedSessionId,
    setSelectedSessionId,
  ] = useState<string | null>(
    null,
  )

  const [
    deepLinkSessionId,
    setDeepLinkSessionId,
  ] = useState<string | null>(
    null,
  )


  useEffect(() => {
    const url =
      new URL(
        window.location.href,
      )

    const sessionId =
      url.searchParams.get(
        'session',
      )

    const sessionDate =
      url.searchParams.get(
        'date',
      )

    if (!sessionId) {
      return
    }

    setDeepLinkSessionId(
      sessionId,
    )

    if (sessionDate) {
      goToDate(
        sessionDate,
      )
    }
  }, [
    goToDate,
  ])


  useEffect(() => {
    if (!deepLinkSessionId) {
      return
    }

    const exists =
      sessions.some(
        (session) =>
          session.id
          === deepLinkSessionId,
      )

    if (!exists) {
      return
    }

    setSelectedSessionId(
      deepLinkSessionId,
    )

    const url =
      new URL(
        window.location.href,
      )

    url.searchParams.delete(
      'session',
    )

    url.searchParams.delete(
      'date',
    )

    window.history.replaceState(
      {},
      '',
      (
        url.pathname
        + url.search
        + url.hash
      ),
    )

    setDeepLinkSessionId(
      null,
    )
  }, [
    sessions,
    deepLinkSessionId,
  ])


  const [
    addSessionDate,
    setAddSessionDate,
  ] = useState<string | null>(
    null,
  )


  const [
    weeklyStats,
    setWeeklyStats,
  ] = useState<TrainingStats | null>(
    null,
  )





  const loadWeeklyStats =
    useCallback(
      async () => {
        try {
          const result =
            await fetchTrainingStats(
              weekStart,
              weekEnd,
            )

          setWeeklyStats(
            result,
          )
        } catch {
          setWeeklyStats(
            null,
          )
        }
      },
      [
        weekStart,
        weekEnd,
      ],
    )


  useEffect(() => {
    void loadWeeklyStats()
  }, [
    loadWeeklyStats,
  ])


  const weekDays =
    getWeekSessions(
      sessions,
      weekStart,
    )


  const trajectoryWeek:
    CoachTrajectoryWeek | undefined =
    trajectory?.weeks.find(
      (week: CoachTrajectoryWeek) =>
        week.weekStart === weekStart,
    )


  const currentWeekStart =
    getCurrentWeekStart()

  const isCurrentWeek =
    weekStart === currentWeekStart


  const isFutureWeek =
    weekStart > currentWeekStart


  const selectedSession =
    selectedSessionId
      ? sessions.find(
          (session) =>
            session.id
            === selectedSessionId,
        )
      : undefined





  const weeklyAssessment =
    coach?.weeklyAssessment

  const weeklyActualPercent = (
    isCurrentWeek
    && weeklyAssessment?.targetLoad
      ? percentageOfTarget(
          weeklyAssessment.actualLoadToDate,
          weeklyAssessment.targetLoad,
        )
      : undefined
  )

  const displayedWeeklyLoad =
    isFutureWeek
      ? 0
      : (
          weeklyStats?.totalLoad
          ?? 0
        )


  function openSession(
    sessionId: string,
  ) {
    setSelectedSessionId(
      sessionId,
    )
  }


  function closeSession() {
    setSelectedSessionId(
      null,
    )
  }


  function openAddSession(
    date: string,
  ) {
    setAddSessionDate(
      date,
    )
  }


  function closeAddSession() {
    setAddSessionDate(
      null,
    )
  }


  return (
    <main
      className="
        mx-auto w-full max-w-[1180px]
        px-4 pb-28 pt-6
        sm:px-6
        lg:px-10 lg:pb-16 lg:pt-10
      "
    >
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        <div className="min-w-0">
          <PlanHeader
            weekRange={formatTrainingWeekRange(weekStart, weekEnd)}
            weekTypeLabel={
              displayedWeeklyPlan?.weekType
                ? formatWeekType(displayedWeeklyPlan.weekType)
                : undefined
            }
            phaseLabel={
              trajectoryWeek
                ? (
                    trajectoryWeek.mode === 'maintenance'
                      ? 'Base'
                      : formatTrainingPhase(trajectoryWeek.phase)
                  )
                : undefined
            }
            phaseWeekIndex={displayedWeeklyPlan?.phaseWeekIndex}
            isCurrentWeek={isCurrentWeek}
            isFutureWeek={isFutureWeek}
            days={weekDays.map((day) => dayLoad(day.date, day.sessions, day.isToday))}
            totals={weekTotals(sessions)}
            actualPercent={weeklyActualPercent}
            actualLoad={displayedWeeklyLoad}
            statusLabel={humanizeWeeklyTrainingStatus(weeklyAssessment?.status ?? 'unavailable')}
            onPreviousWeek={goToPreviousWeek}
            onNextWeek={goToNextWeek}
            onCurrentWeek={goToCurrentWeek}
          />
          <WeeklyVolumeBanner
            weekStart={
              weekStart
            }
            editable={
              weekStart >= currentWeekStart
            }
            onWeekChanged={async () => {
              await refreshSessions()

              window.dispatchEvent(
                new Event(
                  'opencoach:training-changed',
                ),
              )
            }}
          />
          <div className="mt-6">
            <PlanDayList
              days={weekDays}
              physiologicalTestProposals={physiologicalTestProposals}
              onOpenSession={openSession}
              onAddSession={openAddSession}
            />
          </div>
        </div>

        <aside className="mt-8 space-y-4 lg:sticky lg:top-8 lg:mt-0" aria-label="Le coach sur la semaine">
          <RaceReadinessLine
            week={
              trajectoryWeek
            }
            races={
              trajectory?.races
              ?? []
            }
          />
          <WeekOutlookCard
            weekStart={
              weekStart
            }
          />
        </aside>
      </div>


      {selectedSession && (
        <SidePanel
          title={
            selectedSession.title
          }
          open
          onClose={
            closeSession
          }
        >
          <TrainingDetails
            session={
              selectedSession
            }
            onValidateSession={async (
              activityId,
              shoeId,
            ) => {
              const analysis =
                await validateSession(
                  selectedSession.id,
                  activityId,
                  shoeId,
                )

              await loadWeeklyStats()

              return analysis
            }}

            onSkipSession={async () => {
              await updateSessionStatus(
                selectedSession.id,
                'skipped',
              )

              await loadWeeklyStats()
            }}

            onMoveSession={async (
              targetDate,
            ) => {
              await moveSession(
                selectedSession.id,
                targetDate,
              )
            }}

            onSwapSession={async () => {
              await refreshSessions()

              await loadWeeklyStats()
            }}
          />
        </SidePanel>
      )}


      {addSessionDate && (
        <AddTrainingSessionModal
          open
          date={
            addSessionDate
          }
          onClose={() => {
            closeAddSession()

            void loadWeeklyStats()
          }}
        />
      )}
    </main>
  )
}







function getCurrentWeekStart(): string {
  const today = new Date()

  const currentDay =
    today.getDay()

  const mondayOffset =
    currentDay === 0
      ? -6
      : 1 - currentDay

  const monday =
    new Date(today)

  monday.setHours(
    12,
    0,
    0,
    0,
  )

  monday.setDate(
    today.getDate()
    + mondayOffset,
  )

  return formatLocalDate(
    monday,
  )
}


function percentageOfTarget(
  value: number,
  target: number,
): number {
  if (target <= 0) {
    return 0
  }

  return (
    value
    / target
    * 100
  )
}
