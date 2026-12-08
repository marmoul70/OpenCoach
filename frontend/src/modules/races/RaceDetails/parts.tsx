import {
  Check,
  Route,
} from 'lucide-react'

import type {
  Race,
} from '../types'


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
          text-[13px]
          font-medium
          text-[var(--oc-muted)]
        "
      >
        {label}
      </p>

      <p
        className="
          mt-1
          text-[20px]
          font-extrabold
          tabular-nums
          tracking-[-0.03em]
          text-[var(--oc-text)]
        "
      >
        {value}
      </p>
    </div>
  )
}


export function StatusButton({
  active,
  variant,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean
  variant:
    | 'success'
    | 'error'
    | 'neutral'
  icon: typeof Check
  label: string
  onClick: () => void
}) {
  const activeClass =
    variant === 'success'
      ? (
          'border-[var(--oc-accent)]/30 '
          + 'bg-[var(--oc-accent-soft)] '
          + 'text-[var(--oc-accent)] '
          + ''
        )
      : variant === 'error'
        ? (
            'border-red-500/30 '
            + 'bg-red-500/[0.08] '
            + 'text-red-600 '
            + 'dark:text-red-400'
          )
        : (
            'border-[var(--oc-border-strong)] '
            + 'bg-[var(--oc-surface-muted)] '
            + 'text-[var(--oc-text-secondary)] '
            + 'dark:text-[var(--oc-muted-soft)]'
          )

  const inactiveClass =
    (
      'border-[var(--oc-border)] '
      + 'bg-[var(--oc-surface-muted)] '
      + 'text-[var(--oc-muted-soft)] '
      + 'hover:border-[var(--oc-border)] '
      + 'hover:text-[var(--oc-text-secondary)] '
      + 'dark:border-[var(--oc-border)] '
      + 'dark:bg-[var(--oc-surface-muted)] '
      + 'dark:text-[var(--oc-muted)] '
      + 'dark:hover:text-[var(--oc-muted-soft)]'
    )

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        (
          'inline-flex h-9 '
          + 'items-center justify-center '
          + 'gap-1.5 rounded-[9px] '
          + 'border px-3 '
          + 'text-[13px] '
          + 'font-semibold '
          + 'transition'
        ),
        active
          ? activeClass
          : inactiveClass,
      ].join(' ')}
    >
      <Icon
        className="
          h-3.5
          w-3.5
        "
      />

      {label}
    </button>
  )
}


export function NumberField({
  label,
  icon: Icon,
  value,
  onChange,
  placeholder,
  unit,
  step,
}: {
  label: string
  icon: typeof Route
  value: string
  onChange:
    (value: string) => void
  placeholder: string
  unit?: string
  step: string
}) {
  return (
    <label className="block">
      <span
        className="
          mb-1.5
          flex
          items-center
          gap-1.5
          text-[13px]
          font-semibold
                              text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-muted)]
        "
      >
        <Icon
          className="
            h-3.5
            w-3.5
            text-[var(--oc-accent)]
          "
        />

        {label}
      </span>

      <div
        className="
          flex
          h-10
          overflow-hidden
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface-muted)]
          transition
          focus-within:border-[var(--oc-accent)]/30
          focus-within:bg-[var(--oc-surface)]
          dark:border-[var(--oc-border)]
          dark:bg-[var(--oc-surface-muted)]
        "
      >
        <input
          type="number"
          min="0"
          step={step}
          value={value}
          onChange={
            event =>
              onChange(
                event.target.value,
              )
          }
          placeholder={placeholder}
          className="
            min-w-0
            flex-1
            bg-transparent
            px-3
            text-[13px]
            font-medium
            text-[var(--oc-text-secondary)]
            outline-none
            placeholder:text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-text-secondary)]
          "
        />

        {unit && (
          <span
            className="
              flex
              items-center
              border-l
              border-[var(--oc-border)]
              px-3
              text-[13px]
              font-semibold
              text-[var(--oc-muted-soft)]
              dark:border-[var(--oc-border)]
              dark:text-[var(--oc-muted)]
            "
          >
            {unit}
          </span>
        )}
      </div>
    </label>
  )
}


export function ResultItem({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div
      className="
        border-r
        border-b
        border-[var(--oc-border)]
        px-4
        py-3
        even:border-r-0
        dark:border-[var(--oc-border)]
        sm:border-b-0
        sm:even:border-r
        sm:last:border-r-0
      "
    >
      <p
        className="
          text-[13px]
          font-bold
                              text-[var(--oc-muted-soft)]
        "
      >
        {label}
      </p>

      <p
        className="
          mt-1
          text-[14px]
          font-semibold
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


export function RacePriorityBadge({
  priority,
}: {
  priority: Race['priority']
}) {
  const primary =
    priority === 'primary'

  return (
    <span
      className={[
        (
          'inline-flex items-center '
          + 'rounded-full px-2 py-1 '
          + 'text-[13px] font-bold '
          + ''
        ),
        primary
          ? (
              'bg-[var(--oc-accent-soft)] '
              + 'text-[var(--oc-accent)]'
            )
          : (
              'bg-[var(--oc-surface-muted)] '
              + 'text-[var(--oc-muted)]'
            ),
      ].join(' ')}
    >
      {primary
        ? 'A-Race'
        : 'B-Race'}
    </span>
  )
}


export function RaceStatusBadge({
  status,
}: {
  status: Race['status']
}) {
  const config =
    status === 'planned'
      ? {
          label: 'À venir',
          className:
            (
              'bg-[var(--oc-accent-soft)] '
              + 'text-[var(--oc-accent)]'
            ),
        }
      : status === 'completed'
        ? {
            label: 'Terminée',
            className:
              (
                'bg-[var(--oc-accent-soft)] '
                + 'text-[var(--oc-accent)]'
              ),
          }
        : status === 'abandoned'
          ? {
              label: 'Abandon',
              className:
                (
                  'bg-[var(--oc-danger-soft)] '
                  + 'text-[var(--oc-danger)]'
                ),
            }
          : {
              label: 'Non participé',
              className:
                (
                  'bg-[var(--oc-surface-muted)] '
                  + 'text-[var(--oc-muted)]'
                ),
            }

  return (
    <span
      className={[
        (
          'inline-flex items-center '
          + 'rounded-full px-2 py-1 '
          + 'text-[13px] font-bold '
          + ''
        ),
        config.className,
      ].join(' ')}
    >
      {config.label}
    </span>
  )
}
