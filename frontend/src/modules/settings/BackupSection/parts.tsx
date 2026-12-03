import {
  type ReactNode,
} from 'react'

import type {
  BackupStatus,
} from '../backupApi'


export function BackupStatus({
  status,
}: {
  status:
    BackupStatus['status']
}) {
  const success =
    status === 'success'

  const failed =
    status === 'failed'

  return (
    <span
      className={[
        (
          'inline-flex items-center '
          + 'gap-1 rounded-full '
          + 'px-1.5 py-0.5 '
          + 'text-[8px] '
          + 'font-semibold'
        ),
        success
          ? (
              'bg-emerald-50 '
              + 'text-emerald-700 '
              + 'dark:bg-emerald-500/[0.08] '
              + 'dark:text-emerald-400'
            )
          : failed
            ? (
                'bg-red-50 '
                + 'text-red-600 '
                + 'dark:bg-red-500/[0.07] '
                + 'dark:text-red-400'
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
          success
            ? 'bg-emerald-500'
            : failed
              ? 'bg-red-500'
              : 'bg-[var(--oc-muted-soft)]',
        ].join(' ')}
      />

      {
        success
          ? 'Opérationnelle'
          : failed
            ? 'Échec'
            : 'État inconnu'
      }
    </span>
  )
}


export function DataMetric({
  icon,
  label,
  value,
  secondary,
}: {
  icon: ReactNode
  label: string
  value: string
  secondary?: string
}) {
  return (
    <div
      className="
        min-w-0
        px-3
        py-3
        text-center
        not-last:border-r
        not-last:border-[var(--oc-border)]
        dark:not-last:border-white/[0.06]
      "
    >
      <div
        className="
          flex
          items-center
          justify-center
          gap-1
          text-[var(--oc-muted-soft)]
        "
      >
        {icon}

        <span
          className="
            text-[8px]
            font-semibold
            uppercase
            tracking-[0.07em]
          "
        >
          {label}
        </span>
      </div>

      <p
        className="
          mt-1.5
          truncate
          text-[10.5px]
          font-semibold
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {value}
      </p>

      {secondary && (
        <p
          className="
            mt-0.5
            text-[8.5px]
            text-[var(--oc-muted-soft)]
          "
        >
          {secondary}
        </p>
      )}
    </div>
  )
}
