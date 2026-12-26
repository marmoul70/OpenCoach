/**
 * Écran Aujourd'hui (OpenCoach Allure, lot 3).
 *
 * Une seule réponse en haut (forme du jour), puis la séance, le mot du
 * coach, la semaine, le prochain objectif et la météo.
 */

import { Search } from 'lucide-react'

import { openSearch } from '../search/searchApi'
import { PaceSuggestionCard } from '../profile/PaceSuggestionCard'
import { MobilityRow } from '../mobility/MobilityRow'
import { useMobility } from '../mobility/useMobility'
import { ReturnToTrainingBanner } from '../feeling/ReturnToTraining/ReturnToTrainingBanner'
import {
  useEffect,
  useMemo,
} from 'react'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import {
  useAthleteProfile,
} from '../../core/profile'

import {
  PendingSessionsCard,
} from '../coach/PendingSessionsCard'

import {
  SyncHealthBanner,
} from '../coach/SyncHealthBanner'

import {
  useCoachToday,
} from '../coach/useCoachToday'

import {
  PhysiologicalTestProposalCard,
} from '../physiological-tests'

import {
  useRaces,
} from '../races/raceStore'

import type {
  Race,
} from '../races/types'

import {
  fetchBackupStatus,
} from '../settings/backupApi'

import {
  fetchAccount,
} from '../auth/api'

import {
  useTrainingSessions,
} from '../training/trainingStore'

import type {
  TrainingSession,
} from '../training/types'

import {
  WeatherWidget,
} from '../weather/WeatherWidget'

import { BestSlotCard } from '../widgets/BestSlotCard'
import { ShoeWearCard } from '../widgets/ShoeWearCard'
import { useWeeklyReview } from '../coach/WeeklyReview/useWeeklyReview'
import { coachWordLines } from './coachWordLines'
import { WeeklyReviewTeaser } from '../coach/WeeklyReview/WeeklyReviewCard'
import { StartChecklist } from './StartChecklist'
import { WhatsNewCard } from '../whatsNew/WhatsNewCard'
import { TestSuggestionCard } from '../training/TestSuggestion/TestSuggestionCard'

import {
  CoachWord,
  NextRace,
  ReadinessHero,
  TodaySessionCard,
  WeekRibbon,
} from './parts'


interface TodayPageProps {
  onOpenSession: (session: TrainingSession) => void
  onOpenPlan: () => void
  onOpenCoach: () => void
  onOpenFitness: () => void
  onOpenRaces: () => void
  onOpenWeather: () => void
  onOpenFeeling: () => void
}


export function TodayPage({
  onOpenSession,
  onOpenPlan,
  onOpenCoach,
  onOpenFitness,
  onOpenRaces,
  onOpenWeather,
  onOpenFeeling,
}: TodayPageProps) {
  const profile =
    useAthleteProfile()

  const {
    coach,
    loading: coachLoading,
  } = useCoachToday()

  // Bilan de la semaine : du dimanche soir au mercredi.
  const weeklyReview = useWeeklyReview()

  const {
    sessions,
    loading: sessionsLoading,
    goToCurrentWeek,
  } = useTrainingSessions()

  const {
    races,
    loading: racesLoading,
    error: racesError,
  } = useRaces()

  useEffect(() => {
    goToCurrentWeek()
  }, [
    goToCurrentWeek,
  ])

  useBackupFailureToast()

  const today =
    toLocalIsoDate(new Date())

  const weekDays =
    useMemo(
      () => currentWeekDays(new Date()),
      [],
    )

  const weekSessions = sessions.filter(
    (session) => weekDays.includes(session.date),
  )

  const todaySessions = weekSessions.filter(
    (session) => session.date === today,
  )

  const mobility =
    useMobility(today, todaySessions.map((session) => `${session.id}:${session.status}`).join('|'))

  const nextRace =
    pickNextRace(races, today)

  const firstName =
    profile.identity.firstName.trim()

  return (
    <main
      className="
        mx-auto w-full max-w-[1180px]
        px-4 pb-28 pt-6
        sm:px-6
        lg:px-10 lg:pb-16 lg:pt-10
      "
    >
      <header className="mb-6 flex items-end justify-between gap-3 lg:mb-8">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-[var(--oc-muted)]">
            {formatLongDate(new Date())}
          </p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
            {firstName ? `Bonjour ${firstName}` : 'Bonjour'}
          </h1>
        </div>
        <button
          type="button"
          onClick={openSearch}
          aria-label="Rechercher partout"
          title="Rechercher (Ctrl+K)"
          className="hidden h-11 shrink-0 items-center gap-2 rounded-full border lg:flex border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[14px] font-semibold text-[var(--oc-text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[var(--oc-border-strong)]"
        >
          <Search className="h-[18px] w-[18px] text-[var(--oc-accent)]" aria-hidden />
          <span>Rechercher</span>
        </button>
      </header>

      <div className="mb-4 space-y-3 empty:hidden">
        <StartChecklist raceCount={racesLoading || racesError ? null : races.length} />
        <ReturnToTrainingBanner onOpen={onOpenFeeling} />
        <PhysiologicalTestProposalCard />
        <SyncHealthBanner />
        <PendingSessionsCard />
        <PaceSuggestionCard />
        <TestSuggestionCard />
        <WhatsNewCard />
      </div>

      <div
        className="
          flex flex-col gap-4
          lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-5
        "
      >
        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <div className="order-1">
            <ReadinessHero
              readiness={coach?.readiness ?? null}
              loading={coachLoading}
              onOpen={onOpenFitness}
            />
          </div>

          <div className="order-2">
            <TodaySessionCard
              sessions={todaySessions}
              decisions={coach?.sessionDecisions ?? []}
              loading={sessionsLoading && sessions.length === 0}
              emptyWeek={!sessionsLoading && weekSessions.length === 0}
              onOpenSession={onOpenSession}
              onOpenPlan={onOpenPlan}
            />
            <MobilityRow week={mobility} date={today} className="mt-3" />
            <div className="mt-3 empty:hidden">
              <BestSlotCard sessions={todaySessions} date={today} />
            </div>
          </div>

          <div className="order-4">
            <WeekRibbon
              days={weekDays}
              today={today}
              sessions={weekSessions}
              loading={sessionsLoading && sessions.length === 0}
              onOpenPlan={onOpenPlan}
            />
          </div>
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
          {weeklyReview?.showOnToday && (
            <div className="order-3">
              <WeeklyReviewTeaser review={weeklyReview} onOpen={onOpenCoach} />
            </div>
          )}

          <div className="order-3">
            <CoachWord
              lines={coachWordLines(coach?.briefing ?? [])}
              loading={coachLoading}
              onOpenCoach={onOpenCoach}
            />
          </div>

          <div className="order-5">
            <NextRace
              race={nextRace}
              today={today}
              onOpenRaces={onOpenRaces}
            />
          </div>

          <div className="order-6">
            <WeatherWidget
              onClick={onOpenWeather}
            />
          </div>

          <div className="order-7 empty:hidden">
            <ShoeWearCard />
          </div>
        </div>
      </div>
    </main>
  )
}


/**
 * Alerte unique si la sauvegarde nocturne a échoué
 * (reprise de l'ancien tableau de bord).
 */
function useBackupFailureToast() {
  const {
    toast,
  } = useToast()

  useEffect(() => {
    let cancelled = false

    async function checkBackupStatus() {
      try {
        // Sauvegardes réservées à l'administrateur : un autre compte ne demande rien.
        const account = await fetchAccount()
        if (cancelled || !account.is_admin) return
        const status =
          await fetchBackupStatus()

        if (
          cancelled
          || status.status !== 'failed'
          || !status.executedAt
        ) {
          return
        }

        const storageKey =
          'opencoach.backup.failure.seen'

        if (
          window.localStorage.getItem(storageKey)
          === status.executedAt
        ) {
          return
        }

        window.localStorage.setItem(
          storageKey,
          status.executedAt,
        )

        toast({
          type: 'error',
          title: 'Échec de la sauvegarde automatique',
          message:
            status.error
            ?? 'La sauvegarde nocturne de la base OpenCoach a échoué.',
          duration: null,
        })
      } catch {
        // Le contrôle de la sauvegarde ne doit jamais bloquer l'écran.
      }
    }

    void checkBackupStatus()

    return () => {
      cancelled = true
    }
  }, [
    toast,
  ])
}


function pickNextRace(
  races: Race[],
  today: string,
): Race | null {
  const upcoming = races
    .filter((race) => race.status === 'planned' && race.date >= today)
    .sort((left, right) => left.date.localeCompare(right.date))

  return (
    upcoming.find((race) => race.priority === 'primary')
    ?? upcoming[0]
    ?? null
  )
}


function toLocalIsoDate(
  date: Date,
): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}


function currentWeekDays(
  reference: Date,
): string[] {
  const monday = new Date(reference)
  const offset = (reference.getDay() + 6) % 7

  monday.setDate(reference.getDate() - offset)

  return Array.from(
    { length: 7 },
    (_, index) => {
      const day = new Date(monday)
      day.setDate(monday.getDate() + index)
      return toLocalIsoDate(day)
    },
  )
}


function formatLongDate(
  date: Date,
): string {
  const value = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)

  return value.charAt(0).toUpperCase() + value.slice(1)
}
