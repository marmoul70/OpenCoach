import {
  Check,
  Flag,
  Plus,
  RefreshCw,
  Route,
  Trophy,
} from 'lucide-react'

import type {
  Race,
  RacePriority,
  RaceType,
} from '../types'

import {
  formatRaceType,
  resultText,
} from './utils'


export function HeroMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div>
      <p
        className="
          text-[8px]
          font-bold
          uppercase
          tracking-[0.08em]
          text-white/30
        "
      >
        {label}
      </p>

      <p
        className="
          mt-1
          text-[16px]
          font-bold
          tabular-nums
          text-white
        "
      >
        {value}
      </p>
    </div>
  )
}


/* ============================================================
   OVERVIEW
   ============================================================ */


export function RaceOverview({
  upcomingCount,
  completedCount,
  preparationCount,
}: {
  upcomingCount: number
  completedCount: number
  preparationCount: number
}) {
  return (
    <section
      className="
        grid
        grid-cols-3
        overflow-hidden
        rounded-[13px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-[var(--oc-border)]
        dark:bg-[var(--oc-surface)]
      "
    >
      <OverviewMetric
        icon={
          <Flag
            className="
              h-4
              w-4
            "
          />
        }
        value={
          String(
            upcomingCount,
          )
        }
        label="À venir"
      />

      <OverviewMetric
        icon={
          <Route
            className="
              h-4
              w-4
            "
          />
        }
        value={
          String(
            preparationCount,
          )
        }
        label="Préparation"
      />

      <OverviewMetric
        icon={
          <Check
            className="
              h-4
              w-4
            "
          />
        }
        value={
          String(
            completedCount,
          )
        }
        label="Terminées"
      />
    </section>
  )
}


function OverviewMetric({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode
  value: string
  label: string
}) {
  return (
    <div
      className="
        flex
        items-center
        justify-center
        gap-2.5
        border-r
        border-[var(--oc-border)]
        px-3
        py-3
        last:border-r-0
        dark:border-[var(--oc-border)]
      "
    >
      <div
        className="
          text-emerald-500
        "
      >
        {icon}
      </div>

      <div>
        <p
          className="
            text-[15px]
            font-bold
            leading-none
            tabular-nums
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-text-secondary)]
          "
        >
          {value}
        </p>

        <p
          className="
            mt-1
            text-[8px]
            font-semibold
            uppercase
            tracking-[0.07em]
            text-[var(--oc-muted-soft)]
          "
        >
          {label}
        </p>
      </div>
    </div>
  )
}


/* ============================================================
   PREPARATION TIMELINE
   ============================================================ */


export function TableHeader({
  children,
  align = 'left',
}: {
  children: React.ReactNode
  align?: 'left' | 'right'
}) {
  return (
    <th
      className={[
        (
          'px-4 py-2.5 '
          + 'text-[8.5px] '
          + 'font-bold '
          + 'uppercase '
          + 'tracking-[0.08em] '
          + 'text-[var(--oc-muted-soft)]'
        ),
        align === 'right'
          ? 'text-right'
          : 'text-left',
      ].join(' ')}
    >
      {children}
    </th>
  )
}


export function NumberCell({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <td
      className="
        whitespace-nowrap
        px-4
        py-3
        text-right
        text-[10.5px]
        font-medium
        tabular-nums
        text-[var(--oc-text-secondary)]
        dark:text-[var(--oc-muted-soft)]
      "
    >
      {children}
    </td>
  )
}


export function MobileMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div>
      <p
        className="
          text-[8px]
          font-semibold
          uppercase
          tracking-[0.07em]
          text-[var(--oc-muted-soft)]
        "
      >
        {label}
      </p>

      <p
        className="
          mt-0.5
          text-[11px]
          font-semibold
          tabular-nums
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {value}
      </p>
    </div>
  )
}


/* ============================================================
   PILLS / STATES
   ============================================================ */


export function PriorityPill({
  priority,
}: {
  priority: RacePriority
}) {
  const primary =
    priority === 'primary'

  return (
    <span
      className={[
        (
          'inline-flex rounded-full '
          + 'px-2 py-0.5 '
          + 'text-[7.5px] '
          + 'font-bold '
          + 'uppercase '
          + 'tracking-[0.06em]'
        ),
        primary
          ? (
              'bg-emerald-500/[0.08] '
              + 'text-emerald-700 '
              + 'dark:text-emerald-400'
            )
          : (
              'bg-[var(--oc-surface-muted)] '
              + 'text-[var(--oc-muted)] '
              + 'dark:text-[var(--oc-muted-soft)]'
            ),
      ].join(' ')}
    >
      {
        primary
          ? 'A-Race'
          : 'B-Race'
      }
    </span>
  )
}


export function RaceTypePill({
  type,
}: {
  type: RaceType
}) {
  return (
    <span
      className="
        inline-flex
        whitespace-nowrap
        rounded-full
        bg-[var(--oc-surface-muted)]
        px-2
        py-0.5
        text-[8px]
        font-semibold
        text-[var(--oc-muted)]
        dark:bg-[var(--oc-surface-muted)]
        dark:text-[var(--oc-muted-soft)]
      "
    >
      {
        formatRaceType(
          type,
        )
      }
    </span>
  )
}


export function RaceResult({
  race,
}: {
  race: Race
}) {
  return (
    <span>
      {
        resultText(
          race,
        )
      }
    </span>
  )
}


/* ============================================================
   SECTION / STATES
   ============================================================ */


export function SectionHeader({
  eyebrow,
  title,
  trailing,
}: {
  eyebrow: string
  title: string
  trailing?: React.ReactNode
}) {
  return (
    <div
      className="
        flex
        items-center
        justify-between
        gap-3
        border-b
        border-[var(--oc-border)]
        px-4
        py-3
        dark:border-[var(--oc-border)]
        sm:px-5
      "
    >
      <div>
        <p
          className="
            text-[8px]
            font-bold
            uppercase
            tracking-[0.1em]
            text-[var(--oc-muted-soft)]
          "
        >
          {eyebrow}
        </p>

        <h2
          className="
            mt-0.5
            text-[13px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-text-secondary)]
          "
        >
          {title}
        </h2>
      </div>

      {trailing}
    </div>
  )
}


export function NoPrimaryRace({
  onAdd,
}: {
  onAdd: () => void
}) {
  return (
    <section
      className="
        flex
        flex-col
        items-center
        justify-center
        rounded-[15px]
        border
        border-dashed
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        px-5
        py-8
        text-center
        dark:border-[var(--oc-border)]
        dark:bg-[var(--oc-surface)]
      "
    >
      <Trophy
        className="
          h-6
          w-6
          text-emerald-500
        "
      />

      <h2
        className="
          mt-3
          text-[15px]
          font-semibold
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-text-secondary)]
        "
      >
        Aucun objectif principal
      </h2>

      <p
        className="
          mt-1
          max-w-md
          text-[10.5px]
          leading-5
          text-[var(--oc-muted-soft)]
        "
      >
        Ajoute ta prochaine course cible pour que
        OpenCoach puisse structurer la préparation.
      </p>

      <button
        type="button"
        onClick={
          onAdd
        }
        className="
          mt-4
          inline-flex
          h-9
          items-center
          gap-1.5
          rounded-[8px]
          border
          border-emerald-500/25
          bg-emerald-500/[0.07]
          px-3
          text-[10px]
          font-semibold
          text-emerald-700
          dark:text-emerald-400
        "
      >
        <Plus
          className="
            h-3.5
            w-3.5
          "
        />

        Ajouter une course
      </button>
    </section>
  )
}


export function EmptyState({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div
      className="
        px-4
        py-9
        text-center
      "
    >
      <Flag
        className="
          mx-auto
          h-5
          w-5
          text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-text-secondary)]
        "
      />

      <p
        className="
          mt-2
          text-[11px]
          font-semibold
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {title}
      </p>

      <p
        className="
          mt-1
          text-[9.5px]
          text-[var(--oc-muted-soft)]
        "
      >
        {description}
      </p>
    </div>
  )
}


export function LoadingState() {
  return (
    <div
      className="
        flex
        min-h-[260px]
        items-center
        justify-center
        rounded-[14px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-[var(--oc-border)]
        dark:bg-[var(--oc-surface)]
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


export function ErrorState({
  error,
  onRetry,
}: {
  error: string
  onRetry: () => void
}) {
  return (
    <div
      className="
        rounded-[12px]
        border
        border-red-500/15
        bg-red-50
        p-4
        dark:bg-red-500/[0.055]
      "
    >
      <p
        className="
          text-[11px]
          font-semibold
          text-red-600
          dark:text-red-400
        "
      >
        Impossible de charger les courses
      </p>

      <p
        className="
          mt-1
          text-[10px]
          text-red-500/70
        "
      >
        {error}
      </p>

      <button
        type="button"
        onClick={
          onRetry
        }
        className="
          mt-3
          inline-flex
          h-8
          items-center
          gap-1.5
          rounded-[8px]
          border
          border-red-500/20
          px-2.5
          text-[9px]
          font-semibold
          text-red-600
          dark:text-red-400
        "
      >
        <RefreshCw
          className="
            h-3
            w-3
          "
        />

        Réessayer
      </button>
    </div>
  )
}


/* ============================================================
   FORMATTERS
   ============================================================ */
