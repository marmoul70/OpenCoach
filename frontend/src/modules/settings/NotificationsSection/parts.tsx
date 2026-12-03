import {
  type ReactNode,
} from 'react'

import {
  type NotificationState,
} from './utils'


export function NotificationPreference({
  icon,
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  icon: ReactNode
  title: string
  description: string
  checked: boolean
  disabled: boolean

  onChange:
    (checked: boolean) => void
}) {
  return (
    <div
      className="
        flex
        items-center
        gap-3
        border-b
        border-[var(--oc-border)]
        px-4
        py-3
        last:border-b-0
        dark:border-white/[0.06]
      "
    >
      <div
        className={[
          (
            'flex h-8 w-8 '
            + 'shrink-0 '
            + 'items-center '
            + 'justify-center '
            + 'rounded-[9px]'
          ),
          checked
            ? (
                'bg-emerald-50 '
                + 'text-emerald-600 '
                + 'dark:bg-emerald-500/[0.07] '
                + 'dark:text-emerald-400'
              )
            : (
                'bg-[var(--oc-surface-muted)] '
                + 'text-[var(--oc-muted-soft)] '
                + 'dark:bg-[var(--oc-surface-muted)]'
              ),
        ].join(' ')}
      >
        {icon}
      </div>

      <div
        className="
          min-w-0
          flex-1
        "
      >
        <p
          className="
            text-[10.5px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {title}
        </p>

        <p
          className="
            mt-0.5
            text-[9px]
            leading-4
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted)]
          "
        >
          {description}
        </p>
      </div>

      <ModernToggle
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  )
}


export function SubPreference({
  icon,
  title,
  checked,
  disabled,
  onChange,
}: {
  icon: ReactNode
  title: string
  checked: boolean
  disabled: boolean

  onChange:
    (checked: boolean) => void
}) {
  return (
    <div
      className="
        flex
        min-h-9
        items-center
        gap-2
      "
    >
      <div
        className="
          text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-muted)]
        "
      >
        {icon}
      </div>

      <span
        className="
          flex-1
          text-[9.5px]
          font-medium
          text-[var(--oc-muted)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {title}
      </span>

      <ModernToggle
        checked={checked}
        disabled={disabled}
        small
        onChange={onChange}
      />
    </div>
  )
}


export function FutureNotification({
  icon,
  title,
}: {
  icon: ReactNode
  title: string
}) {
  return (
    <div
      className="
        flex
        items-center
        gap-3
        border-t
        border-[var(--oc-border)]
        px-4
        py-3
        opacity-55
        dark:border-white/[0.06]
      "
    >
      <div
        className="
          flex
          h-8
          w-8
          items-center
          justify-center
          rounded-[9px]
          bg-[var(--oc-surface-muted)]
          text-[var(--oc-muted-soft)]
          dark:bg-[var(--oc-surface-muted)]
        "
      >
        {icon}
      </div>

      <div className="flex-1">
        <p
          className="
            text-[10px]
            font-semibold
            text-[var(--oc-muted)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {title}
        </p>

        <p
          className="
            mt-0.5
            text-[8.5px]
            text-[var(--oc-muted-soft)]
          "
        >
          Bientôt disponible
        </p>
      </div>
    </div>
  )
}


function ModernToggle({
  checked,
  disabled,
  small = false,
  onChange,
}: {
  checked: boolean
  disabled: boolean
  small?: boolean

  onChange:
    (checked: boolean) => void
}) {
  const width =
    small
      ? 'w-[36px]'
      : 'w-[42px]'

  const height =
    small
      ? 'h-[20px]'
      : 'h-[24px]'

  const knob =
    small
      ? 'h-[14px] w-[14px]'
      : 'h-[16px] w-[16px]'

  const translate =
    small
      ? 'translate-x-[16px]'
      : 'translate-x-[18px]'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() =>
        onChange(!checked)
      }
      className={[
        (
          'relative inline-flex '
          + `${height} ${width} `
          + 'shrink-0 items-center '
          + 'rounded-full border '
          + 'transition-all duration-200 '
          + 'focus-visible:outline-none '
          + 'focus-visible:ring-2 '
          + 'focus-visible:ring-emerald-500/20 '
          + 'disabled:cursor-not-allowed '
          + 'disabled:opacity-35'
        ),
        checked
          ? (
              'border-emerald-600 '
              + 'bg-emerald-600'
            )
          : (
              'border-[var(--oc-border)] '
              + 'bg-[var(--oc-surface-muted)] '
              + 'dark:border-white/[0.08] '
              + 'dark:bg-[var(--oc-surface-muted)]'
            ),
      ].join(' ')}
    >
      <span
        className={[
          (
            'absolute left-[3px] '
            + `${knob} `
            + 'rounded-full '
            + 'bg-[var(--oc-surface)] '
            + 'shadow-[0_1px_3px_rgba(15,23,42,0.20)] '
            + 'transition-transform '
            + 'duration-200'
          ),
          checked
            ? translate
            : 'translate-x-0',
        ].join(' ')}
      />
    </button>
  )
}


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
          text-[8.5px]
          font-semibold
          uppercase
          tracking-[0.08em]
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
          + 'text-[8px] '
          + 'font-semibold'
        ),
        enabled
          ? (
              'bg-emerald-50 '
              + 'text-emerald-700 '
              + 'dark:bg-emerald-500/[0.08] '
              + 'dark:text-emerald-400'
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
            ? 'bg-emerald-500'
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
          + 'text-[9.5px]'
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
              + 'dark:border-white/[0.06] '
              + 'dark:bg-[var(--oc-surface-muted)]'
            ),
      ].join(' ')}
    >
      {icon}
      {children}
    </div>
  )
}
