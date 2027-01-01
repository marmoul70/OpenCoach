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
          + 'text-[13px] '
          + 'font-semibold'
        ),
        success
          ? (
              'bg-[var(--oc-accent-soft)] '
              + 'text-[var(--oc-accent)] '
              + ' '
              + ''
            )
          : failed
            ? (
                'bg-[var(--oc-danger-soft)] '
                + 'text-[var(--oc-danger)] '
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
          success
            ? 'bg-[var(--oc-accent)]'
            : failed
              ? 'bg-[var(--oc-danger-solid)]'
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
            text-[13px]
            font-semibold
                                  "
        >
          {label}
        </span>
      </div>

      <p
        className="
          mt-1.5
          truncate
          text-[13px]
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
            text-[13px]
            text-[var(--oc-muted-soft)]
          "
        >
          {secondary}
        </p>
      )}
    </div>
  )
}
