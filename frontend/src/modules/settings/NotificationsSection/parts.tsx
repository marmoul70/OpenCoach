import {
  type ReactNode,
} from 'react'

import {
  type NotificationState,
} from './utils'


export function SummaryMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div
      className="
        px-4
        py-3
        first:border-r
        first:border-[var(--oc-border)]
        dark:first:border-white/[0.06]
      "
    >
      <p
        className="
          text-[13px]
          font-semibold
                              text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-muted)]
        "
      >
        {label}
      </p>

      <p
        className="
          mt-1
          text-[13px]
          font-bold
          tabular-nums
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-text-secondary)]
        "
      >
        {value}
      </p>
    </div>
  )
}


export function NotificationStatus({
  state,
}: {
  state: NotificationState
}) {
  const enabled =
    state === 'enabled'

  return (
    <span
      className={[
        (
          'inline-flex items-center '
          + 'gap-1 rounded-full '
          + 'px-1.5 py-0.5 '
          + 'text-[13px] '
          + 'font-semibold'
        ),
        enabled
          ? (
              'bg-[var(--oc-accent-soft)] '
              + 'text-[var(--oc-accent)] '
              + ' '
              + ''
            )
          : (
              'bg-[var(--oc-surface-muted)] '
              + 'text-[var(--oc-muted-soft)] '
              + 'dark:bg-[var(--oc-surface-muted)] '
              + 'dark:text-[var(--oc-muted)]'
            ),
      ].join(' ')}
    >
      <span
        className={[
          (
            'h-1.5 w-1.5 '
            + 'rounded-full'
          ),
          enabled
            ? 'bg-[var(--oc-accent)]'
            : 'bg-[var(--oc-muted-soft)]',
        ].join(' ')}
      />

      {
        enabled
          ? 'Activées'
          : state === 'denied'
            ? 'Bloquées'
            : state === 'unsupported'
              ? 'Indisponibles'
              : 'Désactivées'
      }
    </span>
  )
}


export function StateMessage({
  icon,
  children,
  tone,
}: {
  icon: ReactNode
  children: ReactNode
  tone:
    | 'warning'
    | 'neutral'
}) {
  return (
    <div
      className={[
        (
          'flex items-start gap-2 '
          + 'border-t px-4 py-2.5 '
          + 'text-[13px]'
        ),
        tone === 'warning'
          ? (
              'border-amber-500/10 '
              + 'bg-amber-50/60 '
              + 'text-amber-700 '
              + 'dark:bg-amber-500/[0.05] '
              + 'dark:text-amber-400'
            )
          : (
              'border-[var(--oc-border)] '
              + 'bg-[var(--oc-surface-muted)] '
              + 'text-[var(--oc-muted-soft)] '
              + ' '
              + 'dark:bg-[var(--oc-surface-muted)]'
            ),
      ].join(' ')}
    >
      {icon}
      {children}
    </div>
  )
}
