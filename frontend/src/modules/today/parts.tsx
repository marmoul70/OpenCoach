/**
 * Blocs de l'écran Aujourd'hui (OpenCoach Allure).
 *
 * Une réponse claire en haut (forme du jour), la séance avec son profil
 * d'intensité, le mot du coach, la semaine en un coup d'œil.
 */

import { EASY_RUN_OFFER, holidayName } from './holidays'
import { shortDayMinutes } from './dayMinutes'
import { openRacePage } from '../races/raceRoute'
import { useEffect, useState, type ReactNode } from 'react'

import { fetchCoachTrajectory, type CoachTrajectory } from '../training/trajectoryApi'
import { currentLongRun, phaseSegments, weeksUntilRace } from '../widgets/racePhases'

import {
  ArrowRight,
  Check,
  Moon,
  X,
} from 'lucide-react'

import type {
  CoachReadiness,
  CoachSessionDecision,
} from '../coach/types'

import type {
  Race,
} from '../races/types'

import { SeriesBlocks } from './SeriesBlocks'
import {
  formatTrainingIntensity,
} from '../training/intensity'

import type {
  TrainingSession,
} from '../training/types'

import { useWeekProgress } from '../training/plan/useWeekProgress'
import { isExtraSession, isTrainingSession } from '../training/plan/weekLoad'

import { SessionAlert } from '../feeling/SessionAlert'

import { readinessTiles } from './readinessTiles'

import { NormBar } from '../../components/charts/NormBar'
import { RingGauge } from '../../components/charts/RingGauge'

import { isOutOfRange, OUT_TEXT, OUT_TILE, toneColor, toneWord } from '../../components/ui/indicatorTone'
import { SportWatermark } from '../../components/ui/SportWatermark'

import {
  CardWatermark,
  type WatermarkRhythm,
} from '../../components/ui/CardWatermark'

import {
  sessionZoneSegments,
  zoneColor,
  isNonCardioSession,
  sessionColor,
  readableZone,
} from './zones'


/* ====================================================
   Briques communes
   ==================================================== */

export function Panel({
  children,
  className = '',
  ariaLabel,
  watermark,
}: {
  children: ReactNode
  className?: string
  ariaLabel?: string
  /** Filigrane de la carte principale (CardWatermark). */
  watermark?: ReactNode
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={[
        'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5',
        watermark ? 'oc-watermarked' : '',
        className,
      ].join(' ')}
    >
      {watermark}
      {children}
    </section>
  )
}


export function Kicker({
  children,
}: {
  children: ReactNode
}) {
  return (
    <p className="text-[13px] font-semibold text-[var(--oc-muted)]">
      {children}
    </p>
  )
}


function TextLink({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="
        oc-tap inline-flex items-center gap-1.5
        text-[14px] font-semibold text-[var(--oc-accent)]
        hover:text-[var(--oc-accent-hover)]
      "
    >
      {children}
      <ArrowRight aria-hidden="true" className="h-4 w-4" />
    </button>
  )
}


function Skeleton({
  className,
}: {
  className: string
}) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[8px] bg-[var(--oc-surface-muted)] ${className}`}
    />
  )
}


/* ====================================================
   Forme du jour
   ==================================================== */

const READINESS_LABELS: Record<string, string> = {
  high: 'Prêt à t’entraîner',
  good: 'En bonne forme',
  moderate: 'Forme moyenne, reste à l’écoute',
  low: 'Fatigue : écoute-toi',
  very_low: 'Récupération prioritaire',
}


function readinessColor(
  level: string,
): string {
  if (level === 'high' || level === 'good') {
    return 'var(--oc-success)'
  }

  // Hors de la plage (moyenne, basse, très basse) : orange, jamais rouge (règle des indicateurs).
  return 'var(--oc-warning)'
}


function readinessSummary(
  readiness: CoachReadiness,
): string {
  if (readiness.dataStatus === 'stale') {
    return `Dernières mesures il y a ${readiness.dataAgeDays} j : synchronise ta montre.`
  }

  const alerts =
    readiness.warningCount + readiness.criticalCount

  const coros = readiness.signals.find((signal) => signal.metric === 'coros_recovery')
  const corosText = coros?.currentValue != null
    ? `Récupération COROS ${Math.round(coros.currentValue)} %`
    : null

  if (alerts === 0) {
    return corosText
      ? `${corosText}, mesures dans ta norme.`
      : 'Sommeil, VFC et FC de repos dans ta norme.'
  }

  return alerts === 1
    ? 'Un indicateur à surveiller aujourd’hui.'
    : `${alerts} indicateurs à surveiller aujourd’hui.`
}


export function ReadinessHero({
  readiness,
  loading,
  onOpen,
  rhythm = 'steady',
}: {
  readiness: CoachReadiness | null
  loading: boolean
  onOpen: () => void
  /** Rythme des ondes du filigrane : régulier sur Aujourd'hui, vif sur Forme. */
  rhythm?: WatermarkRhythm
}) {
  if (loading) {
    return (
      <Panel className="flex items-center gap-5">
        <Skeleton className="h-[124px] w-[124px] shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-4 w-24 max-w-full" />
          <Skeleton className="h-6 w-48 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
        </div>
      </Panel>
    )
  }

  if (!readiness) {
    return (
      <Panel>
        <Kicker>Forme du jour</Kicker>
        <p className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
          Pas encore de mesure aujourd’hui
        </p>
        <p className="mt-1 text-[15px] text-[var(--oc-muted)]">
          La note de forme apparaîtra après la synchronisation de ta montre.
        </p>
      </Panel>
    )
  }

  const score =
    Math.round(readiness.score)

  const color =
    readinessColor(readiness.level)

  const tiles = readinessTiles(readiness)

  return (
    <Panel
      ariaLabel="Forme du jour"
      watermark={<CardWatermark variant="waves" rhythm={rhythm} />}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-5 text-left"
      >
        <ReadinessGauge score={score} color={color} />

        <span className="min-w-0 flex-1">
          <Kicker>Forme du jour</Kicker>
          <span className="mt-1 block text-[20px] font-bold leading-tight tracking-[-0.02em] text-[var(--oc-text)] lg:text-[22px]">
            {READINESS_LABELS[readiness.level] ?? 'Forme du jour'}
          </span>
          <span className="mt-1.5 block text-[14px] leading-snug text-[var(--oc-muted)]">
            {readinessSummary(readiness)}
          </span>
        </span>

        <ArrowRight
          aria-hidden="true"
          className="hidden h-5 w-5 shrink-0 text-[var(--oc-muted-soft)] sm:block"
        />
      </button>

      {tiles.length > 0 && (
        <ul className={`mt-4 grid grid-cols-2 gap-2.5 ${tiles.length > 4 ? 'sm:grid-cols-5 [&>li:last-child]:col-span-2 sm:[&>li:last-child]:col-span-1' : 'sm:grid-cols-4'}`} aria-label="Ce qui fait ta note">
          {tiles.map(tile => (
            <li key={tile.metric} className={`rounded-[14px] px-3 py-2.5 ${isOutOfRange(tile.tone) ? OUT_TILE : 'border border-transparent bg-[var(--oc-surface-muted)]'}`}>
              <p className="flex items-center gap-1.5 whitespace-nowrap text-[13px] text-[var(--oc-muted)]">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: toneColor(tile.tone) }} />
                {tile.label}
                {toneWord(tile.tone) && <span className="sr-only"> : {toneWord(tile.tone)}</span>}
              </p>
              <p className={`mt-1 text-[19px] font-bold tabular-nums tracking-[-0.01em] ${isOutOfRange(tile.tone) ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>
                {tile.value}
                {tile.unit && <span className="ml-1 text-[13px] font-semibold text-[var(--oc-muted)]">{tile.unit}</span>}
              </p>
              {tile.scale && (
                <span className="mt-1.5 block">
                  <NormBar scale={tile.scale} value={tile.raw} tone={tile.tone} />
                </span>
              )}
              {tile.note && <p className="mt-1 text-[13px] text-[var(--oc-muted-soft)]">{tile.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}


/** Anneau de la note du jour, ouvert en bas, graduations au quart. */
function ReadinessGauge({ score, color }: { score: number, color: string }) {
  return (
    <RingGauge
      value={score / 100}
      size={124}
      stroke={13}
      color={color}
      ticks={[0.25, 0.5, 0.75]}
      label={`Forme du jour : ${score} sur 100`}
    >
      <span aria-hidden="true" className="text-[38px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[var(--oc-text)]">{score}</span>
      <span aria-hidden="true" className="mt-0.5 text-[13px] text-[var(--oc-muted)]">sur 100</span>
    </RingGauge>
  )
}


/* ====================================================
   Séance du jour
   ==================================================== */

/** Séance annulée : titre barré, comme dans le Plan. */
const STRUCK = 'line-through decoration-[var(--oc-muted)]'


const STATUS_CHIPS: Record<string, { label: string, className: string }> = {
  completed: {
    label: 'Réalisée',
    className: 'bg-[var(--oc-success-soft)] text-[var(--oc-success)]',
  },
  skipped: {
    label: 'Annulée',
    className: 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]',
  },
  planned: {
    label: 'Prévue',
    className: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
  },
}


function formatDuration(
  minutes: number,
): string {
  if (minutes < 60) {
    return `${minutes} min`
  }

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return rest === 0
    ? `${hours} h`
    : `${hours} h ${String(rest).padStart(2, '0')}`
}


function sessionMeta(
  session: TrainingSession,
): string {
  const parts = [
    formatDuration(session.durationMinutes),
  ]

  if (session.distanceKm) {
    parts.push(`${session.distanceKm.toLocaleString('fr-FR')} km`)
  }

  if (session.elevationGainM) {
    parts.push(`D+ ${session.elevationGainM} m`)
  }

  // Sans cardio : ni zone ni intensité, comme dans le Plan.
  const effort = isNonCardioSession(session)
    ? null
    // « Z4: 163–170 bpm » enregistré → « Z4 · 163–170 bpm », comme ailleurs.
    : readableZone(session.heartRateZone) ?? formatTrainingIntensity(session.intensity)
  if (effort && effort !== '—') parts.push(effort)

  return parts.join(' · ')
}


export function ZoneBar({
  session,
}: {
  session: TrainingSession
}) {
  // Sans cardio : une case grise par série, comme dans le Plan.
  const segments = isNonCardioSession(session)
    ? null
    : sessionZoneSegments(session)

  if (!segments) return <SeriesBlocks session={session} size={10} />

  return (
    <div
      role="img"
      aria-label="Profil d’intensité de la séance"
      className="flex h-2.5 gap-[3px]"
    >
      {segments.map((segment, index) => (
        <span
          key={index}
          className="h-full min-w-[6px] rounded-full"
          style={{
            flexGrow: segment.minutes,
            background: zoneColor(segment.zone),
          }}
        />
      ))}
    </div>
  )
}


export function TodaySessionCard({
  sessions,
  decisions,
  loading,
  emptyWeek = false,
  onOpenSession,
  onOpenPlan,
}: {
  sessions: TrainingSession[]
  decisions: CoachSessionDecision[]
  loading: boolean
  /** Aucune séance de la semaine : pas un jour de repos, un programme absent. */
  emptyWeek?: boolean
  onOpenSession: (session: TrainingSession) => void
  onOpenPlan: () => void
}) {
  if (loading) {
    return (
      <Panel className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-2.5 w-full" />
        <Skeleton className="h-10 w-40 !rounded-full" />
      </Panel>
    )
  }

  const training = sessions.filter(
    (session) => session.type !== 'rest',
  )

  if (training.length === 0) {
    const holiday = holidayName(new Date())
    return (
      <Panel ariaLabel="Séance du jour">
        <Kicker>Séance du jour</Kicker>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]">
            <Moon aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[20px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
              {holiday ? `Jour de fête : ${holiday}` : emptyWeek ? 'Rien de prévu cette semaine' : 'Jour de repos'}
            </p>
            <p className="text-[14px] text-[var(--oc-muted)]">
              {holiday ? EASY_RUN_OFFER : emptyWeek ? 'Le programme se crée depuis le Plan.' : 'Récupère : c’est aussi là que tu progresses.'}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <TextLink onClick={onOpenPlan}>Voir le plan de la semaine</TextLink>
        </div>
      </Panel>
    )
  }

  const [main, ...others] = training

  const decision = decisions.find(
    (item) => item.session?.id === main.id,
  )?.decision

  const chip =
    STATUS_CHIPS[main.status] ?? STATUS_CHIPS.planned

  return (
    <Panel ariaLabel="Séance du jour" watermark={<SportWatermark session={main} />}>
      <div className="flex items-center justify-between gap-3">
        <Kicker>Séance du jour</Kicker>
        <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${chip.className}`}>
          {main.status === 'completed' && (
            <Check aria-hidden="true" className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
          )}
          {chip.label}
        </span>
      </div>

      <p className={`mt-2 text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-[var(--oc-text)] ${main.status === 'skipped' ? `${STRUCK} opacity-70` : ''}`}>
        {main.title}
      </p>
      <p className="mt-1 text-[15px] text-[var(--oc-muted)]">
        {sessionMeta(main)}
      </p>

      <div className="mt-4">
        <ZoneBar session={main} />
      </div>

      {main.status === 'planned' && decision?.action === 'caution' && (
        <SessionAlert
          session={{ id: main.id, title: main.title, duration_minutes: main.durationMinutes }}
          reason={decision.reason}
        />
      )}

      {others.map((session) => (
        <button
          key={session.id}
          type="button"
          onClick={() => onOpenSession(session)}
          className="mt-3 flex w-full items-center gap-3 rounded-[8px] bg-[var(--oc-surface-muted)] px-3 py-2.5 text-left"
        >
          <span
            aria-hidden="true"
            className="h-8 w-1.5 shrink-0 rounded-full"
            style={{ background: sessionColor(session) }}
          />
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-[15px] font-semibold text-[var(--oc-text)] ${session.status === 'skipped' ? `${STRUCK} opacity-70` : ''}`}>
              {session.title}
            </span>
            <span className="block text-[13px] text-[var(--oc-muted)]">
              {sessionMeta(session)}
            </span>
          </span>
          <ArrowRight aria-hidden="true" className="h-4 w-4 text-[var(--oc-muted-soft)]" />
        </button>
      ))}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onOpenSession(main)}
          className="
            inline-flex items-center gap-2 rounded-full
            bg-[var(--oc-accent-solid)] px-5 py-2.5
            text-[15px] font-semibold text-white
            transition-colors hover:bg-[var(--oc-accent-solid-hover)]
          "
        >
          {main.status === 'completed' ? 'Voir le débrief' : 'Voir la séance'}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onOpenPlan}
          className="rounded-full px-3 py-2.5 text-[15px] font-semibold text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-hover)]"
        >
          Toute la semaine
        </button>
      </div>
    </Panel>
  )
}


/* ====================================================
   Le mot du coach
   ==================================================== */

export function CoachWord({
  lines,
  loading,
  onOpenCoach,
}: {
  lines: string[]
  loading: boolean
  onOpenCoach: () => void
}) {
  return (
    <Panel ariaLabel="Le mot du coach">
      <Kicker>Le mot du coach</Kicker>

      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
        </div>
      ) : lines.length === 0 ? (
        <p className="mt-2 text-[15px] text-[var(--oc-muted)]">
          Le coach n’a rien de particulier à signaler aujourd’hui.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {lines.slice(0, 4).map((line) => {
            const [head, ...rest] = line.split(' : ')
            const hasHead = rest.length > 0 && head.length <= 28

            return (
              <li
                key={line}
                className="flex gap-3 text-[15px] leading-[1.5] text-[var(--oc-text-secondary)]"
              >
                <span
                  aria-hidden="true"
                  className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]"
                />
                <span>
                  {hasHead ? (
                    <>
                      <span className="font-semibold text-[var(--oc-text)]">{head}</span>
                      {' : '}
                      {rest.join(' : ')}
                    </>
                  ) : line}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-4">
        <TextLink onClick={onOpenCoach}>Analyse complète</TextLink>
      </div>
    </Panel>
  )
}


/* ====================================================
   La semaine
   ==================================================== */

const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']


export function WeekRibbon({
  days,
  today,
  sessions,
  loading,
  onOpenPlan,
}: {
  days: string[]
  today: string
  sessions: TrainingSession[]
  loading: boolean
  onOpenPlan: () => void
}) {
  const training = sessions.filter(
    (session) => isTrainingSession(session) || isExtraSession(session),
  )

  const totals = useWeekProgress(days[0], sessions)

  return (
    <Panel ariaLabel="Cette semaine">
      <button
        type="button"
        onClick={onOpenPlan}
        className="block w-full text-left"
      >
        <div className="flex items-center gap-4">
          <WeekRings
            time={totals.plannedMinutes > 0 ? totals.doneMinutes / totals.plannedMinutes : 0}
            sessions={totals.sessions > 0 ? totals.doneSessions / totals.sessions : 0}
          />
          <div className="min-w-0 flex-1">
            <Kicker>Cette semaine</Kicker>
            <p className="mt-1 flex items-center gap-2 text-[22px] font-extrabold leading-none tracking-[-0.03em] text-[var(--oc-text)]">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />
              {formatDuration(totals.doneMinutes)}
              <span className="text-[15px] font-semibold text-[var(--oc-muted)]">
                / {formatDuration(totals.plannedMinutes)}
              </span>
            </p>
            <p className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold text-[var(--oc-text-secondary)]">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--oc-chart-1)] opacity-60" />
              {totals.doneSessions} / {totals.sessions} séances
              {totals.extraSessions > 0 && (
                <span className="text-[13px] font-semibold text-[var(--oc-accent)]">
                  + {totals.extraSessions} en plus
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {days.map((day, index) => {
            const daySessions = training.filter(
              (session) => session.date === day,
            )

            const main = daySessions[0]
            const isToday = day === today
            const isDone = daySessions.length > 0
              && daySessions.every((session) => session.status === 'completed')
            const isSkipped = daySessions.length > 0
              && daySessions.every((session) => session.status === 'skipped')
            const isPast = day < today

            const color =
              main
                ? sessionColor(main)
                : undefined

            const minutes = daySessions.reduce(
              (total, session) => total + session.durationMinutes,
              0,
            )

            return (
              <div key={day} className="text-center">
                <p
                  className={[
                    'text-[13px]',
                    isToday ? 'font-bold text-[var(--oc-accent)]' : 'font-medium text-[var(--oc-muted)]',
                  ].join(' ')}
                >
                  {DAY_LETTERS[index]}
                </p>

                <div
                  className={[
                    'relative mt-1.5 flex h-12 items-center justify-center rounded-[8px]',
                    isToday ? 'ring-2 ring-[var(--oc-accent)] ring-offset-2 ring-offset-[var(--oc-surface)]' : '',
                    !main ? 'bg-[var(--oc-surface-muted)]' : '',
                  ].join(' ')}
                  style={
                    main
                      ? {
                          background: isDone
                            ? color
                            : `color-mix(in srgb, ${color} 22%, transparent)`,
                          boxShadow: isDone ? undefined : `inset 0 0 0 1.5px ${color}`,
                          opacity: isPast && !isDone ? 0.55 : 1,
                        }
                      : undefined
                  }
                >
                  {isDone && (
                    <Check aria-hidden="true" className="h-4 w-4 text-white" strokeWidth={3} />
                  )}
                  {isSkipped && (
                    <X aria-label="Annulée" className="h-4 w-4 text-[var(--oc-muted)]" strokeWidth={2.5} />
                  )}
                </div>

                <p className={`mt-1.5 text-[13px] text-[var(--oc-muted)] ${isSkipped ? STRUCK : ''}`}>
                  {loading ? '' : minutes > 0 ? shortDayMinutes(minutes) : '—'}
                </p>
              </div>
            )
          })}
        </div>
      </button>
    </Panel>
  )
}


/** Deux anneaux : temps fait (extérieur) et séances faites (intérieur). */
function WeekRings({ time, sessions }: { time: number, sessions: number }) {
  return (
    <span className="relative block h-[76px] w-[76px] shrink-0" aria-hidden="true">
      <RingGauge value={time} size={76} stroke={9} sweep={360} className="absolute left-0 top-0" />
      <RingGauge
        value={sessions}
        size={50}
        stroke={9}
        sweep={360}
        color="color-mix(in srgb, var(--oc-chart-1) 60%, transparent)"
        className="absolute left-[13px] top-[13px]"
      />
    </span>
  )
}


/* ====================================================
   Prochain objectif
   ==================================================== */

export function NextRace({
  race,
  today,
  onOpenRaces,
}: {
  race: Race | null
  today: string
  onOpenRaces: () => void
}) {
  const [trajectory, setTrajectory] = useState<CoachTrajectory | null>(null)

  const raceId = race?.id
  useEffect(() => {
    if (!raceId) return
    let cancelled = false
    fetchCoachTrajectory()
      .then(value => { if (!cancelled) setTrajectory(value) })
      .catch(() => { if (!cancelled) setTrajectory(null) })
    return () => { cancelled = true }
  }, [raceId])

  if (!race) {
    return (
      <Panel ariaLabel="Prochain objectif">
        <Kicker>Prochain objectif</Kicker>
        <p className="mt-1 text-[15px] text-[var(--oc-muted)]">
          Ajoute une course pour que le coach prépare ton plan.
        </p>
        <div className="mt-3">
          <TextLink onClick={onOpenRaces}>Ajouter une course</TextLink>
        </div>
      </Panel>
    )
  }

  const days = Math.round(
    (Date.parse(`${race.date}T00:00:00`) - Date.parse(`${today}T00:00:00`))
    / 86_400_000,
  )

  const date = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${race.date}T00:00:00`))

  const details = [
    `${race.distanceKm.toLocaleString('fr-FR')} km`,
    race.elevationGainM ? `D+ ${race.elevationGainM.toLocaleString('fr-FR')} m` : null,
    date,
  ].filter(Boolean).join(' · ')

  const weeks = weeksUntilRace(trajectory, race.date)
  const segments = phaseSegments(weeks)
  const current = segments.find(segment => segment.current)
  const longRun = currentLongRun(weeks)
  const totalWeeks = segments.reduce((total, segment) => total + segment.weeks, 0)

  return (
    <section
      aria-label="Prochain objectif"
      className="rounded-[14px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5"
    >
      <button
        type="button"
        onClick={() => openRacePage(race.id)}
        className="block w-full text-left"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold text-white/70">
            {race.priority === 'primary' ? 'Objectif principal' : 'Prochaine course'}
          </span>
          <span className="text-[13px] text-white/70">{date}</span>
        </span>

        <span className="mt-2 flex items-baseline gap-2.5">
          <span className="text-[52px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{days}</span>
          <span className="text-[15px] text-white/70">
            {days > 1 ? 'jours' : 'jour'}
            {days >= 14 && ` · ${Math.floor(days / 7)} semaines`}
          </span>
        </span>

        <span className="mt-2 block truncate text-[17px] font-bold tracking-[-0.01em]">{race.name}</span>
        <span className="block text-[14px] text-white/70">{details}</span>

        {segments.length > 1 && (
          <span className="mt-4 block" aria-hidden="true">
            <span className="flex h-2.5 gap-[3px]">
              {segments.map(segment => (
                <span
                  key={`${segment.phase}-${segment.label}`}
                  className={`min-w-[6px] rounded-full ${segment.done || segment.current ? 'bg-[var(--oc-chart-1)]' : 'bg-white/15'}`}
                  style={{ flexGrow: segment.weeks / totalWeeks, flexBasis: 0 }}
                />
              ))}
            </span>
            <span className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[13px]">
              {segments.map(segment => (
                <span key={`${segment.phase}-l`} className={segment.current ? 'font-semibold text-white' : 'text-white/60'}>
                  {segment.label}
                </span>
              ))}
            </span>
          </span>
        )}

        {(current || longRun) && (
          <span className="mt-3 block text-[13px] text-white/70">
            {[
              current ? `Phase en cours : ${current.label.toLowerCase()}` : null,
              longRun ? `sortie longue visée : ${formatDuration(longRun)}` : null,
            ].filter(Boolean).join(' · ')}
          </span>
        )}
      </button>
    </section>
  )
}

