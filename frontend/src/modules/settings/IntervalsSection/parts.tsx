import {
  Activity,
  Check,
  Eye,
  EyeOff,
  CircleAlert,
} from 'lucide-react'

import {
  useState,
} from 'react'


export function ConnectionStatus({
  connected,
}: {
  connected: boolean
}) {
  return (
    <span
      className={[
        (
          'inline-flex items-center '
          + 'gap-1 rounded-full '
          + 'px-1.5 py-0.5 '
          + 'text-[8.5px] '
          + 'font-semibold'
        ),
        connected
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
          connected
            ? 'bg-emerald-500'
            : 'bg-[var(--oc-muted-soft)]',
        ].join(' ')}
      />

      {
        connected
          ? 'Connecté'
          : 'Non connecté'
      }
    </span>
  )
}


export function ServiceMetric({
  label,
  value,
  icon: Icon,
  className = '',
}: {
  label: string
  value: string
  icon: typeof Activity
  className?: string
}) {
  return (
    <div
      className={[
        (
          'px-4 py-3 '
          + 'sm:not-last:border-r '
          + 'sm:not-last:border-[var(--oc-border)] '
          + 'dark:sm:not-last:border-white/[0.06]'
        ),
        className,
      ].join(' ')}
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-[var(--oc-muted-soft)]
        "
      >
        <Icon
          className="
            h-3
            w-3
          "
        />

        <span
          className="
            text-[8.5px]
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
          text-[11px]
          font-semibold
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-text-secondary)]
        "
      >
        {value}
      </p>
    </div>
  )
}


export function ConnectionField({
  label,
  value,
  onChange,
  placeholder,
  icon: Icon,
  type = 'text',
  showVisibilityToggle = false,
}: {
  label: string
  value: string
  onChange:
    (value: string) => void
  placeholder?: string
  icon: typeof Activity
  type?: string
  showVisibilityToggle?: boolean
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div>
      <span
        className="
          mb-1.5
          block
          text-[9px]
          font-semibold
          uppercase
          tracking-[0.07em]
          text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-muted)]
        "
      >
        {label}
      </span>

      <div
        className="
          flex
          h-10
          items-center
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface-muted)]
          px-3
          focus-within:border-emerald-500/40
          focus-within:ring-2
          focus-within:ring-emerald-500/[0.08]
          dark:border-white/[0.07]
          dark:bg-[var(--oc-surface-muted)]
        "
      >
        <Icon
          className="
            mr-2
            h-3.5
            w-3.5
            shrink-0
            text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-text-secondary)]
          "
        />

        <input
          aria-label={label}
          type={type === 'password' && showVisibilityToggle && visible ? 'text' : type}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onChange={
            event =>
              onChange(
                event.target.value,
              )
          }
          className="
            min-w-0
            flex-1
            bg-transparent
            text-[11px]
            font-medium
            text-[var(--oc-text)]
            outline-none
            placeholder:text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-text)]
            dark:placeholder:text-[var(--oc-text-secondary)]
          "
        />

        {showVisibilityToggle && (
          <button
            type="button"
            onClick={() => setVisible(current => !current)}
            aria-label={visible ? 'Masquer le cookie saisi' : 'Afficher le cookie saisi'}
            title={visible ? 'Masquer' : 'Afficher'}
            className="ml-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--oc-muted-soft)] transition hover:bg-black/[0.04] hover:text-[var(--oc-text)] dark:hover:bg-white/[0.06]"
          >
            {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  )
}


export function ModernToggle({
  checked,
  onChange,
}: {
  checked: boolean
  onChange:
    (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={
        checked
          ? 'Désactiver l’intégration'
          : 'Activer l’intégration'
      }
      onClick={() =>
        onChange(!checked)
      }
      className={[
        (
          'relative inline-flex '
          + 'h-[24px] w-[42px] '
          + 'shrink-0 items-center '
          + 'rounded-full border '
          + 'transition-all duration-200 '
          + 'focus-visible:outline-none '
          + 'focus-visible:ring-2 '
          + 'focus-visible:ring-emerald-500/20'
        ),
        checked
          ? (
              'border-emerald-600 '
              + 'bg-emerald-600 '
              + 'shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]'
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
            + 'h-[16px] w-[16px] '
            + 'rounded-full bg-[var(--oc-surface)] '
            + 'shadow-[0_1px_3px_rgba(15,23,42,0.20)] '
            + 'transition-transform duration-200'
          ),
          checked
            ? 'translate-x-[18px]'
            : 'translate-x-0',
        ].join(' ')}
      />

      <span
        aria-hidden="true"
        className={[
          (
            'absolute h-[4px] w-[4px] '
            + 'rounded-full transition-opacity'
          ),
          checked
            ? (
                'left-[8px] '
                + 'bg-white/80 '
                + 'opacity-100'
              )
            : (
                'right-[8px] '
                + 'bg-slate-400/50 '
                + 'opacity-70 '
                + 'dark:bg-white/25'
              ),
        ].join(' ')}
      />
    </button>
  )
}


export function StatusMessage({
  message,
  error = false,
}: {
  message: string
  error?: boolean
}) {
  return (
    <div
      className={[
        (
          'mt-3 flex items-start '
          + 'gap-2 rounded-[8px] '
          + 'px-2.5 py-2 '
          + 'text-[9.5px]'
        ),
        error
          ? (
              'bg-red-50 '
              + 'text-red-600 '
              + 'dark:bg-red-500/[0.06] '
              + 'dark:text-red-400'
            )
          : (
              'bg-emerald-50 '
              + 'text-emerald-700 '
              + 'dark:bg-emerald-500/[0.07] '
              + 'dark:text-emerald-400'
            ),
      ].join(' ')}
    >
      {
        error
          ? (
              <CircleAlert
                className="
                  mt-px
                  h-3
                  w-3
                  shrink-0
                "
              />
            )
          : (
              <Check
                className="
                  mt-px
                  h-3
                  w-3
                  shrink-0
                "
              />
            )
      }

      {message}
    </div>
  )
}
