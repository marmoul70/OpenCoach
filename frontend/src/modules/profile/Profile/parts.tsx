import {
  type ReactNode,
} from 'react'


export function SnapshotMetric({
  label,
  value,
  unit,
}: {
  label: string
  value: string
  unit?: string
}) {
  return (
    <div
      className="
        px-3
        py-3
        text-center
        sm:px-4
      "
    >
      <div
        className="
          flex
          items-baseline
          justify-center
          gap-1
        "
      >
        <span
          className="
            text-[19px]
            font-bold
            tabular-nums
            tracking-[-0.035em]
            text-[var(--oc-text)]
           
          "
        >
          {value}
        </span>

        {unit && value !== '—' && (
          <span
            className="
              text-[13px]
              font-medium
              text-[var(--oc-muted)]
             
            "
          >
            {unit}
          </span>
        )}
      </div>

      <p
        className="
          mt-1
          text-[13px]
          font-semibold
                              text-[var(--oc-muted)]
         
        "
      >
        {label}
      </p>
    </div>
  )
}


export function ReadMetric({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div
      className="
        rounded-[10px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface-muted)]
        p-3
       
       
      "
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-[var(--oc-muted)]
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
          mt-2
          text-[14px]
          font-semibold
          text-[var(--oc-text)]
         
        "
      >
        {value}
      </p>
    </div>
  )
}


export function CompactMetric({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div
      className="
        rounded-[9px]
        bg-[var(--oc-surface-muted)]
        px-2.5
        py-2.5
        text-center
       
      "
    >
      <p
        className="
          text-[13px]
          font-semibold
          tabular-nums
          text-[var(--oc-text)]
         
        "
      >
        {value}
      </p>

      <p
        className="
          mt-1
          text-[8.5px]
          font-semibold
                              text-[var(--oc-muted)]
         
        "
      >
        {label}
      </p>
    </div>
  )
}


export function ModernField({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step,
}: {
  label: ReactNode
  value: string
  onChange: (
    value: string,
  ) => void
  unit?: string
  min?: string
  max?: string
  step?: string
}) {
  return (
    <label>
      <span
        className="
          mb-1.5
          block
          text-[13px]
          font-semibold
                              text-[var(--oc-muted)]
         
        "
      >
        {label}
      </span>

      <div
        className="
          flex
          h-10
          items-center
          overflow-hidden
          rounded-[9px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface-muted)]
          transition
          focus-within:border-[var(--oc-accent)]/30
          focus-within:ring-2
          focus-within:ring-[var(--oc-accent)]/20
         
         
        "
      >
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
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
            px-3
            text-[13px]
            font-medium
            text-[var(--oc-text)]
            outline-none
           
          "
        />

        {unit && (
          <span
            className="
              pr-3
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            {unit}
          </span>
        )}
      </div>
    </label>
  )
}
