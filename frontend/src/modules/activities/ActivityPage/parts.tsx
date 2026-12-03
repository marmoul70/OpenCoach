import {
  Activity,
} from 'lucide-react'

import {
  formatSportType,
} from './utils'


export function SummaryMetric({
  icon,
  value,
  label,
  wideOnMobile = false,
}: {
  icon: React.ReactNode
  value: string
  label: string
  wideOnMobile?: boolean
}) {
  return (
    <div
      className={[
        (
          'flex min-w-0 '
          + 'items-center gap-2.5 '
          + 'border-[var(--oc-border)] '
          + 'px-3 py-3 '
          + 'dark:border-[var(--oc-border)] '
          + 'sm:border-r '
          + 'sm:last:border-r-0'
        ),
        wideOnMobile
          ? (
              'col-span-2 '
              + 'border-t '
              + 'sm:col-span-1 '
              + 'sm:border-t-0'
            )
          : (
              'border-b '
              + 'odd:border-r '
              + 'sm:border-b-0'
            ),
      ].join(' ')}
    >
      <div
        className="
          flex
          h-8
          w-8
          shrink-0
          items-center
          justify-center
          rounded-[9px]
          bg-emerald-50
          text-emerald-600
          dark:bg-emerald-500/[0.07]
          dark:text-emerald-400
        "
      >
        {icon}
      </div>

      <div className="min-w-0">
        <p
          className="
            truncate
            text-[16px]
            font-bold
            tracking-[-0.02em]
            tabular-nums
            text-[var(--oc-text)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {value}
        </p>

        <p
          className="
            mt-0.5
            text-[8px]
            font-semibold
            uppercase
            tracking-[0.07em]
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          {label}
        </p>
      </div>
    </div>
  )
}


export function ActivityTableHeader({
  children,
  align = 'left',
  hiddenOnTablet = false,
}: {
  children: React.ReactNode
  align?: 'left' | 'right'
  hiddenOnTablet?: boolean
}) {
  return (
    <th
      className={[
        (
          'px-3 py-2.5 '
          + 'text-[8.5px] '
          + 'font-bold '
          + 'uppercase '
          + 'tracking-[0.08em] '
          + 'text-[var(--oc-muted-soft)] '
          + 'dark:text-[var(--oc-muted)]'
        ),
        align === 'right'
          ? 'text-right'
          : 'text-left',
        hiddenOnTablet
          ? 'hidden lg:table-cell'
          : '',
      ].join(' ')}
    >
      {children}
    </th>
  )
}


export function ActivityNumberCell({
  children,
  hiddenOnTablet = false,
}: {
  children: React.ReactNode
  hiddenOnTablet?: boolean
}) {
  return (
    <td
      className={[
        (
          'whitespace-nowrap '
          + 'px-3 py-3 '
          + 'text-right '
          + 'text-[11px] '
          + 'font-medium '
          + 'tabular-nums '
          + 'text-[var(--oc-text-secondary)] '
          + 'dark:text-[var(--oc-muted-soft)]'
        ),
        hiddenOnTablet
          ? 'hidden lg:table-cell'
          : '',
      ].join(' ')}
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
          dark:text-[var(--oc-muted)]
        "
      >
        {label}
      </p>

      <p
        className="
          mt-0.5
          text-[12px]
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


export function SportPill({
  sport,
}: {
  sport: string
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
        dark:bg-[var(--oc-surface)]/[0.045]
        dark:text-[var(--oc-muted-soft)]
      "
    >
      {
        formatSportType(
          sport,
        )
      }
    </span>
  )
}


export function EmptyActivityState({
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
        py-10
        text-center
      "
    >
      <Activity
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
          text-[12px]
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
          text-[10px]
          text-[var(--oc-muted-soft)]
        "
      >
        {description}
      </p>
    </div>
  )
}
