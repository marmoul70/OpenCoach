/**
 * Bilan d'une course terminée ou abandonnée : temps comparé à l'objectif, tronçons,
 * gestion de l'allure, récupération et prochaine course.
 */

import {
  useEffect,
  useState,
} from 'react'

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Flag,
  Trophy,
} from 'lucide-react'


import { SECTION_COLORS } from '../raceCourseApi'

import {
  fetchRaceDebrief,
  type RaceDebrief,
} from '../raceDebriefApi'

import { formatPlanDuration } from '../racePlanApi'
import { RaceReplay } from './RaceReplay'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { useRemembered } from '../../../core/cache/remembered'


const VERDICTS = {
  ahead: { label: 'Objectif battu', className: 'bg-[var(--oc-accent-solid)] text-white' },
  on_target: { label: 'Objectif tenu', className: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' },
  behind: { label: "Au-delà de l'objectif", className: 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]' },
} as const

const ABANDONED = { label: 'DNF', className: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]' }

const NEXT_VERDICTS: Record<string, string> = {
  realistic: 'objectif réaliste',
  ambitious: 'objectif ambitieux',
  comfortable: 'objectif avec de la marge',
}

const KIND_ICONS = {
  climb: ArrowUpRight,
  descent: ArrowDownRight,
  flat: ArrowRight,
}

const KIND_LABELS = {
  climb: 'Montée',
  descent: 'Descente',
  flat: 'Roulant',
}


function km(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}


function signedDuration(minutes: number): string {
  const sign = minutes > 0 ? '+' : minutes < 0 ? '−' : ''
  return `${sign}${formatPlanDuration(Math.abs(minutes))}`
}


function longDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).replace(/ 1 /, ' 1er ')
}


export function RaceDebriefSection({ raceId }: { raceId: string }) {
  const [debrief, setDebrief] = useRemembered<RaceDebrief | null>(`race-debrief:${raceId}`, null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail === raceId) setVersion(value => value + 1)
    }
    window.addEventListener('opencoach:race-course-updated', refresh)
    return () => window.removeEventListener('opencoach:race-course-updated', refresh)
  }, [raceId])

  useEffect(() => {
    let cancelled = false
    fetchRaceDebrief(raceId)
      .then(data => {
        if (!cancelled) setDebrief(data)
      })
      .catch(reason => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Bilan indisponible.')
      })
    return () => {
      cancelled = true
    }
  }, [raceId, version, setDebrief])

  if (error) {
    return <p className="text-[13px] text-[var(--oc-muted)]">{error}</p>
  }

  if (!debrief) {
    return <LoadingLines lines={4} label="Chargement du bilan de la course" className="py-2" />
  }

  const abandoned = debrief.status === 'abandoned'
  const verdict = abandoned ? ABANDONED : debrief.verdict ? VERDICTS[debrief.verdict] : null
  const hasEstimate = debrief.estimated_time_min_minutes != null && debrief.estimated_time_max_minutes != null

  return (
    <section
      aria-label="Bilan de course"
      className="space-y-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] font-bold text-[var(--oc-text)]">
          <Trophy className="h-4 w-4 text-[var(--oc-accent)]" />
          Bilan de course
        </p>
        {verdict && (
          <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${verdict.className}`}>
            {verdict.label}
          </span>
        )}
      </div>

      <p className="text-[17px] font-bold leading-snug tracking-[-0.02em] text-[var(--oc-text)]">
        {debrief.headline}
      </p>

      {debrief.race_minutes != null && (
        <div className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
          <Figure label="Temps de course" value={formatPlanDuration(debrief.race_minutes)} />
          {abandoned
            ? <Figure label="Distance" value={debrief.distance_km != null ? `${km(debrief.distance_km)} km` : '—'} />
            : (
                <>
                  <Figure label="Objectif" value={debrief.target_minutes ? formatPlanDuration(debrief.target_minutes) : '—'} />
                  <Figure
                    label="Écart"
                    value={debrief.delta_target_minutes != null ? signedDuration(debrief.delta_target_minutes) : '—'}
                  />
                </>
              )}
          <Figure label="Arrêts" value={debrief.stop_minutes != null ? formatPlanDuration(debrief.stop_minutes) : '—'} />
        </div>
      )}

      {hasEstimate && (
        <p className="text-[13px] text-[var(--oc-muted)]">
          Estimation du coach la veille : {formatPlanDuration(debrief.estimated_time_min_minutes!)} à{' '}
          {formatPlanDuration(debrief.estimated_time_max_minutes!)}.
        </p>
      )}

      {debrief.pacing && (
        <div>
          <h4 className="mb-2 text-[13px] font-bold text-[var(--oc-text)]">Gestion de l'allure</h4>
          <div className="grid grid-cols-2 gap-2">
            <Half label="1re moitié" minutes={debrief.pacing.first_half_minutes} />
            <Half
              label="2de moitié"
              minutes={debrief.pacing.second_half_minutes}
              note={`${debrief.pacing.split_ratio >= 1 ? '+' : '−'}${Math.round(Math.abs(debrief.pacing.split_ratio - 1) * 100)} %${
                debrief.pacing.planned_split_ratio != null
                  ? ` (prévu ${debrief.pacing.planned_split_ratio >= 1 ? '+' : '−'}${Math.round(Math.abs(debrief.pacing.planned_split_ratio - 1) * 100)} %)`
                  : ''
              }`}
            />
          </div>
        </div>
      )}

      <RaceReplay debrief={debrief} />

      {debrief.sections.length > 0 && (
        <div>
          <h4 className="mb-2 text-[13px] font-bold text-[var(--oc-text)]">Tronçon par tronçon</h4>
          <ol className="divide-y divide-[var(--oc-border)] rounded-[12px] border border-[var(--oc-border)]">
            {debrief.sections.map(section => {
              const Icon = KIND_ICONS[section.kind]
              const late = section.delta_minutes >= 1
              const early = section.delta_minutes <= -1
              return (
                <li key={section.index} className="flex items-center gap-3 px-3 py-2.5">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ background: SECTION_COLORS[section.kind] }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-[var(--oc-text)]">
                      {KIND_LABELS[section.kind]} · km {km(section.start_km)} → {km(section.end_km)}
                    </span>
                    <span className="block text-[13px] text-[var(--oc-muted)]">
                      Prévu {formatPlanDuration(section.planned_minutes)} · réel {formatPlanDuration(section.actual_minutes)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[14px] font-bold tabular-nums ${
                      late ? 'text-[var(--oc-warning)]' : early ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'
                    }`}
                  >
                    {late || early ? signedDuration(section.delta_minutes) : '='}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      {debrief.highlights.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-[13px] font-bold text-[var(--oc-text)]">À retenir</h4>
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
            {debrief.highlights.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
      )}

      {(debrief.activity_notes?.length ?? 0) > 0 && (
        <div>
          <h4 className="mb-1.5 text-[13px] font-bold text-[var(--oc-text)]">Ce que dit ta sortie</h4>
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
            {debrief.activity_notes?.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
      )}

      {debrief.recovery && (
        <div className="rounded-[12px] bg-[var(--oc-surface-muted)] p-3.5">
          <p className="flex items-center gap-2 text-[14px] font-bold text-[var(--oc-text)]">
            <CalendarClock className="h-4 w-4 text-[var(--oc-accent)]" />
            Récupération : {debrief.recovery.easy_days} jours faciles
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">
            Intensité possible à partir du {longDate(debrief.recovery.intensity_from)}.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
            {debrief.recovery.items.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
      )}

      {debrief.next_race && (
        <div className="flex items-start gap-3 border-t border-[var(--oc-border)] pt-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
            <Flag className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[var(--oc-muted)]">Prochaine course</p>
            <p className="text-[15px] font-bold text-[var(--oc-text)]">{debrief.next_race.name}</p>
            <p className="mt-0.5 text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
              {debrief.next_race.estimated_time_min_minutes != null && debrief.next_race.estimated_time_max_minutes != null
                ? `Estimation recalculée avec tes dernières sorties : ${formatPlanDuration(debrief.next_race.estimated_time_min_minutes)} à ${formatPlanDuration(debrief.next_race.estimated_time_max_minutes)}`
                : 'Estimation indisponible : renseigne ta VMA dans le profil'}
              {debrief.next_race.verdict ? ` · ${NEXT_VERDICTS[debrief.next_race.verdict]}` : ''}.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}


function Figure({ label, value }: { label: string, value: string }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</p>
      <p className="mt-0.5 text-[18px] font-extrabold tabular-nums tracking-[-0.02em] text-[var(--oc-text)]">{value}</p>
    </div>
  )
}


function Half({ label, minutes, note }: { label: string, minutes: number, note?: string }) {
  return (
    <div className="rounded-[12px] border border-[var(--oc-border)] px-3 py-2.5">
      <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
      <p className="text-[17px] font-extrabold tabular-nums text-[var(--oc-text)]">{formatPlanDuration(minutes)}</p>
      {note && <p className="text-[13px] text-[var(--oc-muted)]">{note}</p>}
    </div>
  )
}
