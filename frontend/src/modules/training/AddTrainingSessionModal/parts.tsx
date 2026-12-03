import type {
  ReactNode,
} from 'react'


export function FieldLabel({
  children,
}: {
  children: string
}) {
  return (
    <p
      className="
        mb-1.5
        text-[9.5px]
        font-semibold
        uppercase
        tracking-[0.08em]
        text-[var(--oc-muted)]
        text-[var(--oc-muted)]
      "
    >
      {children}
    </p>
  )
}


export function TextField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder?: string
  onChange: (
    value: string,
  ) => void
}) {
  return (
    <label>
      <FieldLabel>
        {label}
      </FieldLabel>

      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) =>
          onChange(
            event.target.value,
          )
        }
        className="
          h-10
          w-full
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          px-3
          text-[11.5px]
          text-[var(--oc-text)]
          outline-none
          transition
          placeholder:text-[var(--oc-muted)]
          focus:border-emerald-500/45
          focus:ring-2
          focus:ring-emerald-500/[0.08]
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]/[0.025]
          text-[var(--oc-text-secondary)]
          dark:placeholder:text-[var(--oc-text-secondary)]
        "
      />
    </label>
  )
}


export function UnitField({
  label,
  unit,
  value,
  onChange,
}: {
  label: string
  unit: string
  value: string
  onChange: (
    value: string,
  ) => void
}) {
  return (
    <label>
      <FieldLabel>
        {label}
      </FieldLabel>

      <div
        className="
          flex
          h-10
          items-center
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]/[0.025]
        "
      >
        <input
          type="number"
          min="0"
          step="0.1"
          value={value}
          onChange={(event) =>
            onChange(
              event.target.value,
            )
          }
          className="
            min-w-0
            flex-1
            bg-transparent
            px-3
            text-[11.5px]
            text-[var(--oc-text)]
            outline-none
            text-[var(--oc-text-secondary)]
          "
        />

        <span
          className="
            pr-3
            text-[10px]
            text-[var(--oc-muted)]
          "
        >
          {unit}
        </span>
      </div>
    </label>
  )
}


export function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (
    value: string,
  ) => void
  children: ReactNode
}) {
  return (
    <label>
      <FieldLabel>
        {label}
      </FieldLabel>

      <select
        value={value}
        onChange={(event) =>
          onChange(
            event.target.value,
          )
        }
        className="
          h-10
          w-full
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          px-3
          text-[11.5px]
          text-[var(--oc-text)]
          outline-none
          focus:border-emerald-500/45
          focus:ring-2
          focus:ring-emerald-500/[0.08]
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          text-[var(--oc-text-secondary)]
        "
      >
        {children}
      </select>
    </label>
  )
}
