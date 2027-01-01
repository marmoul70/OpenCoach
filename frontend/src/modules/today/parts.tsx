/**
 * Blocs de l'écran Aujourd'hui (OpenCoach Allure).
 *
 * Une réponse claire en haut (forme du jour), la séance avec son profil
 * d'intensité, le mot du coach, la semaine en un coup d'œil.
 */

import { EASY_RUN_OFFER, holidayName } from './holidays'
import { shortDayMinutes } from './dayMinutes'
import { openRacePage } from '../races/raceRoute'
import { useEffect } from 'react'
import type { CoachToday } from '../coach/types'
import { coachWord } from './coachWord'

import { fetchCoachTrajectory, type CoachTrajectory } from '../training/trajectoryApi'
import { currentLongRun, phaseSegments, weeksUntilRace } from '../widgets/racePhases'

import {
  Check,
  MessageSquareQuote,
  Moon,
  X,
} from 'lucide-react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import {
  Card,
  CardChevron,
  CardHeader,
  CardMessage,
  CardPrimaryButton,
  CardSkeleton,
  type CardTone,
} from '../../components/ui/Card'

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
import { extraText, programmeMinutes } from '../training/plan/weekLoad'
import { isExtraSession, isTrainingSession } from '../training/plan/weekLoad'

import { SessionAlert } from '../feeling/SessionAlert'

import { alertCount, alertSentence, readinessLabel, readinessTiles } from './readinessTiles'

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
import { useRemembered } from '../../core/cache/remembered'


/* ====================================================
   Forme du jour
   ==================================================== */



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

  const alerts = alertCount(readiness)

  const coros = readiness.signals.find((signal) => signal.metric === 'coros_recovery')
  // « Récupération COROS 88 % », ou « Récupération de ta montre 88 % » : la source vient du texte du serveur.
  const source = coros?.reason.match(/^Récupération (COROS|de ta montre)/)?.[1] ?? 'de ta montre'
  const corosText = coros?.currentValue != null
    ? `Récupération ${source} ${Math.round(coros.currentValue)} %`
    : null

  if (alerts === 0) {
    return corosText
      ? `${corosText}, mesures dans ta norme.`
      : 'Sommeil, VFC et FC de repos dans ta norme.'
  }

  return alertSentence(alerts)
}


// Mesure hors de sa plage sur la carte foncée : orange chaud, lisible sur le fond nuit.
const NIGHT_OUT_TILE = 'border border-[color-mix(in_srgb,var(--oc-night-warm)_45%,transparent)] bg-[color-mix(in_srgb,var(--oc-night-warm)_14%,transparent)]'

export function ReadinessHero({
  readiness,
  loading,
  onOpen,
  rhythm = 'steady',
  failed = false,
  onRetry,
  tone = 'surface',
}: {
  readiness: CoachReadiness | null
  loading: boolean
  onOpen: () => void
  /** `night` : carte foncée, la plus importante de la page (Forme). */
  tone?: CardTone
  /** Rythme des ondes du filigrane : régulier sur Aujourd'hui, vif sur Forme. */
  rhythm?: WatermarkRhythm
  /** Le conseil du jour n'a pas pu être chargé (≠ pas encore de mesure). */
  failed?: boolean
  onRetry?: () => void
}) {
  const night = tone === 'night'
  const sk = night ? 'oc-skeleton oc-skeleton-night' : 'oc-skeleton'
  if (loading) {
    return (
      <Card ariaLabel="Forme du jour" tone={tone}>
        <span className="sr-only">Chargement…</span>
        <div aria-hidden="true" className="flex items-center gap-4">
          <span className={`${sk} block h-[108px] w-[108px] shrink-0 rounded-full`} />
          <div className="min-w-0 flex-1 space-y-3">
            <span className={`${sk} block h-4 w-24 max-w-full rounded-[8px]`} />
            <span className={`${sk} block h-6 w-40 max-w-full rounded-[8px]`} />
            <span className={`${sk} block h-4 w-48 max-w-full rounded-[8px]`} />
          </div>
        </div>
      </Card>
    )
  }

  if (!readiness) {
    return (
      <Card ariaLabel="Forme du jour" tone={tone}>
        <CardHeader title="Forme du jour" />
        {failed ? (
          <CardMessage
            kind="error"
            title="Forme du jour indisponible"
            text="Le serveur n’a pas répondu. Vérifie ta connexion puis réessaie."
            action={onRetry ? { label: 'Réessayer', onClick: onRetry } : undefined}
          />
        ) : (
          <CardMessage
            kind="empty"
            title="Pas encore de mesure aujourd’hui"
            text="La note de forme apparaîtra après la synchronisation de ta montre."
          />
        )}
      </Card>
    )
  }

  const score =
    Math.round(readiness.score)

  const color =
    readinessColor(readiness.level)

  const tiles = readinessTiles(readiness)

  return (
    <Card
      ariaLabel="Forme du jour"
      tone={tone}
      watermark={night ? <NightWatermark motif="pulse" /> : <CardWatermark variant="waves" rhythm={rhythm} />}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Forme du jour : ${score} %, ${readinessLabel(readiness.level).toLowerCase()}. Ouvrir Forme`}
        className="group flex w-full items-center gap-4 text-left"
      >
        <ReadinessGauge score={score} color={color} night={night} />

        <span className="min-w-0 flex-1">
          <span className={`block text-[13px] font-semibold ${night ? 'text-white/70' : 'text-[var(--oc-muted)]'}`}>Forme du jour</span>
          <span className={`mt-0.5 block text-[18px] font-bold leading-tight tracking-[-0.02em] text-balance ${night ? 'text-white' : 'text-[var(--oc-text)]'} sm:text-[20px] lg:text-[22px]`}>
            {readinessLabel(readiness.level)}
          </span>
          <span className={`mt-1 block text-[14px] leading-snug ${night ? 'text-[var(--oc-night-text-3)]' : 'text-[var(--oc-muted)]'}`}>
            {readinessSummary(readiness)}
          </span>
        </span>

        <CardChevron />
      </button>

      {tiles.length > 0 && (
        <ul className={`mt-4 grid grid-cols-2 gap-2 ${tiles.length > 4 ? 'sm:grid-cols-5 [&>li:last-child]:col-span-2 sm:[&>li:last-child]:col-span-1' : 'sm:grid-cols-4'}`} aria-label="Ce qui fait ta note">
          {tiles.map(tile => (
            <li key={tile.metric} className={`rounded-[10px] px-3 py-2 ${isOutOfRange(tile.tone) ? (night ? NIGHT_OUT_TILE : OUT_TILE) : night ? 'border border-white/[0.12] bg-white/[0.08]' : 'border border-transparent bg-[var(--oc-surface-muted)]'}`}>
              <p className={`flex items-center gap-1.5 whitespace-nowrap text-[13px] ${night ? 'text-[var(--oc-night-text-4)]' : 'text-[var(--oc-muted)]'}`}>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: toneColor(tile.tone) }} />
                {tile.label}
                {toneWord(tile.tone) && <span className="sr-only"> : {toneWord(tile.tone)}</span>}
              </p>
              <p className={`mt-0.5 text-[18px] font-bold tabular-nums tracking-[-0.01em] ${isOutOfRange(tile.tone) ? (night ? 'text-[var(--oc-night-warm)]' : OUT_TEXT) : night ? 'text-white' : 'text-[var(--oc-text)]'}`}>
                {tile.value}
                {tile.unit && <span className={`ml-1 text-[13px] font-semibold ${night ? 'text-[var(--oc-night-text-4)]' : 'text-[var(--oc-muted)]'}`}>{tile.unit}</span>}
              </p>
              {tile.scale && (
                <span className="mt-1.5 block">
                  <NormBar scale={tile.scale} value={tile.raw} tone={tile.tone} />
                </span>
              )}
              {tile.note && <p className={`mt-1 text-[13px] ${night ? 'text-[var(--oc-night-text-4)]' : 'text-[var(--oc-muted-soft)]'}`}>{tile.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}


/** Anneau de la note du jour, ouvert en bas, graduations au quart. */
function ReadinessGauge({ score, color, night = false }: { score: number, color: string, night?: boolean }) {
  return (
    <RingGauge
      value={score / 100}
      size={108}
      stroke={12}
      color={color}
      track={night ? 'rgba(255,255,255,0.12)' : undefined}
      ticks={[0.25, 0.5, 0.75]}
      label={`Forme du jour : ${score} %`}
    >
      <span aria-hidden="true" className={`text-[34px] font-extrabold leading-none tracking-[-0.04em] tabular-nums ${night ? 'text-white' : 'text-[var(--oc-text)]'}`}>{score}</span>
      <span aria-hidden="true" className={`mt-0.5 text-[14px] font-semibold ${night ? 'text-white/70' : 'text-[var(--oc-muted)]'}`}>%</span>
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
    return <CardSkeleton variant="main" tone="night" label="Séance du jour" lines={['w-28', 'w-56', 'w-full', 'w-40']} />
  }

  const training = sessions.filter(
    (session) => session.type !== 'rest',
  )

  if (training.length === 0) {
    const holiday = holidayName(new Date())
    return (
      <Card variant="main" tone="night" ariaLabel="Séance du jour" watermark={<NightWatermark motif="trace" />}>
        <CardHeader title="Séance du jour" />
        <CardMessage
          kind="empty"
          icon={Moon}
          title={holiday ? `Jour de fête : ${holiday}` : emptyWeek ? 'Rien de prévu cette semaine' : 'Jour de repos'}
          text={holiday ? EASY_RUN_OFFER : emptyWeek ? 'Le programme se crée depuis le Plan.' : 'Récupère : c’est aussi là que tu progresses.'}
        />
        <div className="mt-4">
          <CardPrimaryButton onClick={onOpenPlan}>{emptyWeek ? 'Créer mon programme' : 'Voir ma semaine'}</CardPrimaryButton>
        </div>
      </Card>
    )
  }

  const [main, ...others] = training

  const decision = decisions.find(
    (item) => item.session?.id === main.id,
  )?.decision

  const chip =
    STATUS_CHIPS[main.status] ?? STATUS_CHIPS.planned

  return (
    <Card variant="main" tone="night" ariaLabel="Séance du jour" watermark={<SportWatermark session={main} />}>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold text-white/70">Séance du jour</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${main.status === 'completed' ? 'bg-white/15 text-white' : 'bg-white/10 text-[var(--oc-night-text-2)]'}`}>
          {main.status === 'completed' && (
            <Check aria-hidden="true" className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
          )}
          {chip.label}
        </span>
      </div>

      <p className={`mt-1.5 text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-white ${main.status === 'skipped' ? `${STRUCK} opacity-70` : ''}`}>
        {main.title}
      </p>
      <p className="mt-0.5 text-[15px] text-[var(--oc-night-text-3)]">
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
          className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-[10px] bg-white/10 px-3 py-2 text-left transition-colors duration-150 hover:bg-white/15"
        >
          <span
            aria-hidden="true"
            className="h-8 w-1.5 shrink-0 rounded-full"
            style={{ background: sessionColor(session) }}
          />
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-[15px] font-semibold text-white ${session.status === 'skipped' ? `${STRUCK} opacity-70` : ''}`}>
              {session.title}
            </span>
            <span className="block text-[13px] text-[var(--oc-night-text-3)]">
              {sessionMeta(session)}
            </span>
          </span>
          <CardChevron />
        </button>
      ))}

      <div className="mt-5">
        <CardPrimaryButton onClick={() => onOpenSession(main)}>
          {main.status === 'completed' ? 'Voir le débrief' : 'Voir la séance'}
        </CardPrimaryButton>
      </div>
    </Card>
  )
}


/* ====================================================
   Le mot du coach
   ==================================================== */

export function CoachWord({
  coach,
  loading,
  failed = false,
  onRetry,
  onOpenCoach,
}: {
  coach: CoachToday | null
  loading: boolean
  /** Le conseil du jour n'a pas pu être chargé. */
  failed?: boolean
  onRetry?: () => void
  onOpenCoach: () => void
}) {
  if (loading) {
    return <CardSkeleton label="Le mot du coach" lines={['w-28', 'w-full', 'w-5/6']} />
  }

  if (failed || !coach) {
    return (
      <Card ariaLabel="Le mot du coach">
        <CardHeader title="Le mot du coach" />
        <CardMessage
          kind="error"
          title="Le coach n’a pas pu être joint"
          text="Vérifie ta connexion puis réessaie."
          action={onRetry ? { label: 'Réessayer', onClick: onRetry } : undefined}
        />
      </Card>
    )
  }

  const word = coachWord(coach)

  return (
    <Card onOpen={onOpenCoach} openLabel={`Le mot du coach : ${word.headline}. Ouvrir l’analyse du coach`}>
      <span className="flex items-start gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <MessageSquareQuote className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-h-5 items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-[var(--oc-muted)]">Le mot du coach</span>
            <CardChevron />
          </span>
          <span className="mt-0.5 block text-[17px] font-bold leading-snug text-[var(--oc-text)]">{word.headline}</span>
        </span>
      </span>
      <span className="mt-2 block text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{word.summary}</span>
      <span className="mt-3 flex flex-wrap gap-1.5">
        {word.chips.map(chip => (
          <span
            key={chip.label}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold ${chip.out ? `${OUT_TILE} ${OUT_TEXT}` : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}
          >
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${chip.out ? 'bg-[var(--oc-warning)]' : 'bg-[var(--oc-accent)]'}`} />
            {chip.label}
          </span>
        ))}
      </span>
    </Card>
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
  const extra = extraText(totals)

  return (
    <Card
      onOpen={onOpenPlan}
      openLabel={`Cette semaine : ${formatDuration(programmeMinutes(totals))} sur ${formatDuration(totals.plannedMinutes)}, ${totals.doneSessions} séances sur ${totals.sessions}${extra ? `, ${extra}` : ''}. Ouvrir le Plan`}
    >
        <div className="flex items-center gap-4">
          <WeekRings
            time={totals.plannedMinutes > 0 ? programmeMinutes(totals) / totals.plannedMinutes : 0}
            sessions={totals.sessions > 0 ? totals.doneSessions / totals.sessions : 0}
          />
          <div className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-[var(--oc-muted)]">Cette semaine</span>
            <p className="mt-0.5 flex items-center gap-2 text-[22px] font-extrabold leading-none tracking-[-0.03em] text-[var(--oc-text)]">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />
              {formatDuration(programmeMinutes(totals))}
              <span className="text-[15px] font-semibold text-[var(--oc-muted)]">
                / {formatDuration(totals.plannedMinutes)}
              </span>
            </p>
            <p className="mt-1 flex items-center gap-2 text-[15px] font-semibold text-[var(--oc-text-secondary)]">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--oc-chart-1)] opacity-60" />
              {totals.doneSessions} / {totals.sessions} séances
            </p>
            {extra && <p className="mt-1 text-[13px] font-semibold text-[var(--oc-accent)]">{extra}</p>}
          </div>
          <CardChevron />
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
                    'relative mt-1.5 flex h-10 items-center justify-center rounded-[8px]',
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
    </Card>
  )
}


/** Deux anneaux : temps fait (extérieur) et séances faites (intérieur). */
function WeekRings({ time, sessions }: { time: number, sessions: number }) {
  return (
    <span className="relative block h-[60px] w-[60px] shrink-0" aria-hidden="true">
      <RingGauge value={time} size={60} stroke={7} sweep={360} className="absolute left-0 top-0" />
      <RingGauge
        value={sessions}
        size={40}
        stroke={7}
        sweep={360}
        color="color-mix(in srgb, var(--oc-chart-1) 60%, transparent)"
        className="absolute left-[10px] top-[10px]"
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
  const [trajectory, setTrajectory] = useRemembered<CoachTrajectory | null>('coach-trajectory', null)

  const raceId = race?.id
  useEffect(() => {
    if (!raceId) return
    let cancelled = false
    fetchCoachTrajectory()
      .then(value => { if (!cancelled) setTrajectory(value) })
      .catch(() => { if (!cancelled) setTrajectory(null) })
    return () => { cancelled = true }
  }, [raceId, setTrajectory])

  if (!race) {
    return (
      <Card ariaLabel="Prochain objectif">
        <CardHeader title="Prochain objectif" action={{ label: 'Ajouter une course', onClick: onOpenRaces }} />
        <p className="mt-1 text-[15px] text-[var(--oc-muted)]">
          Ajoute une course pour que le coach prépare ton plan.
        </p>
      </Card>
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
    <Card
      onOpen={() => openRacePage(race.id)}
      openLabel={`${race.priority === 'primary' ? 'Objectif principal' : 'Prochaine course'} : ${race.name}, dans ${days} ${days > 1 ? 'jours' : 'jour'}. Ouvrir la course`}
    >
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold text-[var(--oc-muted)]">
            {race.priority === 'primary' ? 'Objectif principal' : 'Prochaine course'}
          </span>
          <span className="text-[13px] text-[var(--oc-muted)]">{date}</span>
        </span>

        <span className="mt-1 flex items-baseline gap-2.5">
          <span className="text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{days}</span>
          <span className="text-[15px] text-[var(--oc-muted)]">
            {days > 1 ? 'jours' : 'jour'}
            {days >= 14 && ` · ${Math.floor(days / 7)} semaines`}
          </span>
        </span>

        <span className="mt-2 block truncate text-[17px] font-bold tracking-[-0.01em]">{race.name}</span>
        <span className="block text-[14px] text-[var(--oc-muted)]">{details}</span>

        {segments.length > 1 && (
          <span className="mt-4 block" aria-hidden="true">
            <span className="flex h-2.5 gap-[3px]">
              {segments.map(segment => (
                <span
                  key={`${segment.phase}-${segment.label}`}
                  className={`min-w-[6px] rounded-full ${segment.done || segment.current ? 'bg-[var(--oc-chart-1)]' : 'bg-[var(--oc-surface-muted)]'}`}
                  style={{ flexGrow: segment.weeks / totalWeeks, flexBasis: 0 }}
                />
              ))}
            </span>
            <span className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[13px]">
              {segments.map(segment => (
                <span key={`${segment.phase}-l`} className={segment.current ? 'font-semibold text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}>
                  {segment.label}
                </span>
              ))}
            </span>
          </span>
        )}

        {(current || longRun) && (
          <span className="mt-3 block text-[13px] text-[var(--oc-muted)]">
            {[
              current ? `Phase en cours : ${current.label.toLowerCase()}` : null,
              longRun ? `sortie longue visée : ${formatDuration(longRun)}` : null,
            ].filter(Boolean).join(' · ')}
          </span>
        )}
    </Card>
  )
}

