/**
 * En-tête de l'onglet Plan (OpenCoach Allure, lot 5) : semaine affichée et
 * navigation, phase de préparation, puis un panneau « la semaine » avec la
 * bande de charge (un trait par jour) et les chiffres clés en grand.
 */

import {
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import type {
  DayLoad,
  WeekTotals,
} from './weekLoad'

import {
  formatMinutes,
} from './weekLoad'

import {
  WeekLoadStrip,
} from './WeekLoadStrip'

import {
  CardWatermark,
} from '../../../components/ui/CardWatermark'


interface PlanHeaderProps {
  weekRange: string
  phaseLabel?: string
  phaseWeekIndex?: number
  weekTypeLabel?: string
  isCurrentWeek: boolean
  isFutureWeek: boolean
  days: DayLoad[]
  totals: WeekTotals
  actualPercent?: number
  actualLoad: number
  statusLabel: string
  onPreviousWeek: () => void
  onNextWeek: () => void
  onCurrentWeek: () => void
}


const NAV_BUTTON = `
  inline-flex h-10 w-10 items-center justify-center rounded-full
  border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]
  transition hover:border-[var(--oc-border-strong)]
`


export function PlanHeader({
  weekRange,
  phaseLabel,
  phaseWeekIndex,
  weekTypeLabel,
  isCurrentWeek,
  isFutureWeek,
  days,
  totals,
  actualPercent,
  actualLoad,
  statusLabel,
  onPreviousWeek,
  onNextWeek,
  onCurrentWeek,
}: PlanHeaderProps) {
  const phase = [
    phaseLabel,
    phaseWeekIndex ? `semaine ${phaseWeekIndex}` : null,
    weekTypeLabel,
  ]
    .filter(Boolean)
    .join(' · ')

  const loadValue =
    isCurrentWeek && actualPercent !== undefined
      ? `${Math.round(actualPercent)} %`
      : isFutureWeek
        ? '—'
        : String(Math.round(actualLoad))

  const loadLabel =
    isCurrentWeek && actualPercent !== undefined
      ? 'de la charge visée'
      : isFutureWeek
        ? 'charge à venir'
        : 'charge réalisée'

  return (
    <header className="mb-5 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-[var(--oc-muted)]">
            {weekRange.replace(/^Semaine du /, 'Du ')}
          </p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
            {isCurrentWeek ? 'Ta semaine' : isFutureWeek ? 'Semaine à venir' : 'Semaine passée'}
          </h1>
          {phase && (
            <p className="mt-2 text-[14px] font-semibold text-[var(--oc-accent)]">
              {phase}
            </p>
          )}
        </div>

        <nav aria-label="Navigation de la semaine" className="flex items-center gap-2">
          <button type="button" onClick={onPreviousWeek} aria-label="Semaine précédente" className={NAV_BUTTON}>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          {!isCurrentWeek && (
            <button
              type="button"
              onClick={onCurrentWeek}
              className="h-10 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] hover:border-[var(--oc-border-strong)]"
            >
              Cette semaine
            </button>
          )}
          <button type="button" onClick={onNextWeek} aria-label="Semaine suivante" className={NAV_BUTTON}>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      </div>

      <section
        aria-label="La semaine en un coup d'œil"
        className="oc-watermarked rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5"
      >
        <CardWatermark variant="waves" rhythm="steady" />
        <WeekLoadStrip days={days} />

        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--oc-border)] pt-4">
          <div>
            <dt className="text-[13px] font-medium text-[var(--oc-muted)]">Séances</dt>
            <dd className="mt-0.5 text-[24px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">
              {totals.doneSessions}
              <span className="text-[15px] font-semibold text-[var(--oc-muted)]"> / {totals.sessions}</span>
            </dd>
            {totals.extraSessions > 0 && (
              <dd className="text-[13px] font-semibold text-[var(--oc-accent)]">
                + {totals.extraSessions} en plus
              </dd>
            )}
          </div>
          <div>
            <dt className="text-[13px] font-medium text-[var(--oc-muted)]">Temps</dt>
            <dd className="mt-0.5 text-[24px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">
              {formatMinutes(totals.doneMinutes)}
            </dd>
            <dd className="text-[13px] text-[var(--oc-muted)]">
              sur {formatMinutes(totals.plannedMinutes)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] font-medium text-[var(--oc-muted)]">Charge</dt>
            <dd className="mt-0.5 text-[24px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">
              {loadValue}
            </dd>
            <dd className="text-[13px] text-[var(--oc-muted)]">
              {loadLabel}
            </dd>
          </div>
        </dl>

        {isCurrentWeek && (
          <p className="mt-3 text-[13px] font-semibold text-[var(--oc-text-secondary)]">
            {statusLabel}
          </p>
        )}
      </section>
    </header>
  )
}
