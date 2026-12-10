/**
 * Cartes de l'onglet Courses (OpenCoach Allure, lot 5) : le grand encart de
 * l'objectif principal (compte à rebours), la carte d'une course et le
 * chemin de préparation vers l'objectif.
 */

import {
  ChevronRight,
  MapPin,
} from 'lucide-react'

import type {
  Race,
} from '../types'

import {
  daysUntil,
  formatDateLong,
  formatDuration,
  formatNumber,
  formatRaceType,
  formatStatus,
  resultText,
} from './utils'

import {
  CardWatermark,
} from '../../../components/ui/CardWatermark'

import {
  useRaceProfile,
} from '../useRaceProfile'


function raceFacts(
  race: Race,
): string {
  return [
    `${formatNumber(race.distanceKm)} km`,
    race.elevationGainM ? `D+ ${formatNumber(race.elevationGainM)} m` : null,
    formatRaceType(race.type),
  ]
    .filter(Boolean)
    .join(' · ')
}


function countdownLabel(
  days: number,
): string {
  if (days === 0) {
    return "Aujourd'hui"
  }

  if (days === 1) {
    return 'Demain'
  }

  return `Dans ${days} jours`
}


export function RaceHero({
  race,
  preparationCount,
  onOpen,
}: {
  race: Race
  preparationCount: number
  onOpen: () => void
}) {
  const profile = useRaceProfile(race.id)
  const days = Math.max(0, daysUntil(race.date))
  const weeks = Math.floor(days / 7)

  const metrics: Array<[string, string]> = [
    ['Distance', `${formatNumber(race.distanceKm)} km`],
    ['Dénivelé', race.elevationGainM ? `${formatNumber(race.elevationGainM)} m` : '—'],
    ['Objectif', race.targetTimeMinutes ? formatDuration(race.targetTimeMinutes) : '—'],
  ]

  return (
    <section
      aria-label="Objectif principal"
      className="oc-watermarked rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]"
    >
      <CardWatermark variant="strata" profile={profile} />
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="flex items-baseline gap-2 lg:flex-col lg:items-start lg:gap-0">
          <span className="text-[64px] font-extrabold leading-none tabular-nums tracking-[-0.05em] text-[var(--oc-accent)] lg:text-[88px]">
            {days}
          </span>
          <span className="text-[17px] font-bold text-[var(--oc-text)]">
            {days > 1 ? 'jours' : 'jour'}
            {weeks >= 2 && (
              <span className="font-medium text-[var(--oc-muted)]"> · {weeks} semaines</span>
            )}
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[var(--oc-accent)]">
            Objectif principal
          </p>
          <h2 className="mt-1 text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[var(--oc-text)] lg:text-[32px]">
            {race.name}
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[15px] text-[var(--oc-muted)]">
            <span className="first-letter:">{formatDateLong(race.date)}</span>
            {race.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {race.location}
              </span>
            )}
          </p>

          <dl className="mt-4 grid grid-cols-3 gap-3">
            {metrics.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</dt>
                <dd className="text-[22px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--oc-border)] px-5 py-3.5 sm:px-6">
        <p className="text-[14px] text-[var(--oc-text-secondary)]">
          {preparationCount > 0
            ? `${preparationCount} course${preparationCount > 1 ? 's' : ''} de préparation avant le jour J`
            : 'Aucune course de préparation prévue'}
        </p>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--oc-accent)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
        >
          Voir la course
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}


function DateBlock({
  date,
}: {
  date: string
}) {
  const value = new Date(`${date}T12:00:00`)
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(value).replace('.', '')

  return (
    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[8px] bg-[var(--oc-surface-muted)] ring-1 ring-[var(--oc-border)]">
      <span className="text-[20px] font-extrabold leading-none tabular-nums text-[var(--oc-text)]">
        {value.getDate()}
      </span>
      <span className="mt-0.5 text-[13px] font-semibold text-[var(--oc-muted)]">
        {month}
      </span>
    </div>
  )
}


function RaceBadge({
  race,
}: {
  race: Race
}) {
  if (race.status !== 'planned') {
    const tone = race.status === 'completed'
      ? 'bg-[var(--oc-success-soft)] text-[var(--oc-success)]'
      : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'

    return (
      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${tone}`}>
        {formatStatus(race.status)}
      </span>
    )
  }

  return race.priority === 'primary'
    ? (
        <span className="shrink-0 rounded-full bg-[var(--oc-accent)] px-2.5 py-0.5 text-[13px] font-semibold text-white">
          Objectif
        </span>
      )
    : (
        <span className="shrink-0 rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">
          Préparation
        </span>
      )
}


export function RaceCard({
  race,
  onOpen,
}: {
  race: Race
  onOpen: () => void
}) {
  const days = daysUntil(race.date)
  const planned = race.status === 'planned'

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center gap-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-border-strong)]"
    >
      <DateBlock date={race.date} />

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 min-w-0 text-[16px] font-bold tracking-[-0.015em] text-[var(--oc-text)]">
            {race.name}
          </h3>
          <RaceBadge race={race} />
        </div>
        <p className="mt-0.5 text-[14px] text-[var(--oc-muted)]">
          {[race.location, raceFacts(race)].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-1 text-[14px] font-semibold text-[var(--oc-text-secondary)]">
          {planned ? countdownLabel(Math.max(0, days)) : resultText(race)}
        </p>
      </div>

      <ChevronRight className="hidden h-5 w-5 shrink-0 text-[var(--oc-muted-soft)] transition group-hover:text-[var(--oc-text)] sm:block" aria-hidden="true" />
    </button>
  )
}


/** Chemin vers l'objectif : les courses de préparation, puis l'objectif. */
export function RaceTimeline({
  races,
  goal,
  onOpen,
}: {
  races: Race[]
  goal: Race
  onOpen: (raceId: string) => void
}) {
  const steps = [...races, goal]

  return (
    <ol className="relative space-y-3">
      {steps.map((race, index) => (
        <li key={race.id} className="relative flex gap-3 sm:gap-4">
          <div className="relative flex w-5 shrink-0 justify-center">
            {index < steps.length - 1 && (
              <span className="absolute bottom-[-12px] top-7 w-0.5 bg-[var(--oc-border-strong)]" aria-hidden="true" />
            )}
            <span
              className={[
                'relative mt-6 block rounded-full',
                race.id === goal.id
                  ? 'h-5 w-5 bg-[var(--oc-accent)] ring-4 ring-[var(--oc-accent-soft)]'
                  : 'h-3.5 w-3.5 border-2 border-[var(--oc-accent)] bg-[var(--oc-surface)]',
              ].join(' ')}
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1">
            <RaceCard race={race} onOpen={() => onOpen(race.id)} />
          </div>
        </li>
      ))}
    </ol>
  )
}
