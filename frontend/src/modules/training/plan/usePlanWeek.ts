/** Données de la semaine affichée dans le Plan. */

import { useEffect, useMemo, useState } from 'react'

import { useCoachToday } from '../../coach/useCoachToday'
import { useMobility } from '../../mobility/useMobility'
import { getPendingPhysiologicalTests, type PhysiologicalTestProposal } from '../../physiological-tests'
import { useTrainingSessions } from '../trainingStore'
import { formatLocalDate, getWeekSessions } from '../trainingWeekCalendar'
import { fetchCoachTrajectory, type CoachTrajectory } from '../trajectoryApi'
import { fetchTrainingWeeklyPlan, type TrainingWeeklyPlan } from '../weeklyPlanApi'

import { sessionsVersion } from './weekDays'
import { raceRoad } from './raceRoadWeeks'
import { useWeekProgress } from './useWeekProgress'
import { dayLoad } from './weekLoad'

const CHANGED = 'opencoach:training-changed'

const STATUS: Record<string, string> = {
  aligned: 'Dans la cible',
  under_target: 'Sous la cible',
  over_target: 'Au-dessus de la cible',
}

function mondayOf(day: Date): string {
  const monday = new Date(day)
  monday.setHours(12, 0, 0, 0)
  monday.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return formatLocalDate(monday)
}

export function usePlanWeek() {
  const store = useTrainingSessions()
  const { sessions, weekStart, weekEnd, refreshSessions, goToDate } = store
  const { coach } = useCoachToday()
  const [weeklyPlan, setWeeklyPlan] = useState<TrainingWeeklyPlan | null>(null)
  const [trajectory, setTrajectory] = useState<CoachTrajectory | null>(null)
  const [proposals, setProposals] = useState<PhysiologicalTestProposal[]>([])
  // Recharge la semaine affichée après la création d'un programme.
  const [planVersion, setPlanVersion] = useState(0)

  useEffect(() => {
    let active = true
    fetchTrainingWeeklyPlan(weekStart)
      .then(plan => { if (active) setWeeklyPlan(plan) })
      .catch(() => { if (active) setWeeklyPlan(null) })
    return () => { active = false }
  }, [weekStart, planVersion])

  useEffect(() => {
    let active = true
    fetchCoachTrajectory()
      .then(result => { if (active) setTrajectory(result) })
      .catch(() => { if (active) setTrajectory(null) })
    return () => { active = false }
  }, [planVersion])

  useEffect(() => {
    let active = true
    const load = () => {
      getPendingPhysiologicalTests()
        .then(result => { if (active) setProposals(result) })
        .catch(() => { if (active) setProposals([]) })
    }
    load()
    window.addEventListener(CHANGED, load)
    return () => {
      active = false
      window.removeEventListener(CHANGED, load)
    }
  }, [])

  const today = formatLocalDate(new Date())
  const currentWeekStart = mondayOf(new Date())
  const isCurrentWeek = weekStart === currentWeekStart
  const days = useMemo(() => getWeekSessions(sessions, weekStart), [sessions, weekStart])
  const mobility = useMobility(weekStart, sessionsVersion(days))
  const totals = useWeekProgress(weekStart, sessions)
  const road = useMemo(() => raceRoad(trajectory), [trajectory])

  async function changed() {
    await refreshSessions()
    window.dispatchEvent(new Event(CHANGED))
  }

  async function programmeCreated(createdWeek: string) {
    // Semaine trop entamée : le programme commence lundi prochain.
    goToDate(createdWeek)
    await refreshSessions()
    setPlanVersion(version => version + 1)
    window.dispatchEvent(new Event(CHANGED))
  }

  return {
    ...store,
    weekEnd,
    today,
    currentWeekStart,
    isCurrentWeek,
    isFutureWeek: weekStart > currentWeekStart,
    isPastWeek: weekStart < currentWeekStart,
    days,
    loads: days.map(day => dayLoad(day.date, day.sessions, day.isToday)),
    totals,
    mobility,
    proposals,
    road,
    trajectory,
    weeklyPlan,
    trajectoryWeek: trajectory?.weeks.find(week => week.weekStart === weekStart),
    planVersion,
    status: isCurrentWeek ? STATUS[coach?.weeklyAssessment?.status ?? ''] ?? null : null,
    changed,
    programmeCreated,
  }
}
