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
            text-slate-950
            dark:text-white
          "
        >
          {value}
        </span>

        {unit && value !== '—' && (
          <span
            className="
              text-[9px]
              font-medium
              text-slate-400
              dark:text-slate-500
            "
          >
            {unit}
          </span>
        )}
      </div>

      <p
        className="
          mt-1
          text-[9px]
          font-semibold
          uppercase
          tracking-[0.08em]
          text-slate-400
          dark:text-slate-500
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
        border-black/[0.055]
        bg-slate-50
        p-3
        dark:border-white/[0.055]
        dark:bg-white/[0.022]
      "
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-slate-400
        "
      >
        {icon}

        <span
          className="
            text-[9px]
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
          mt-2
          text-[14px]
          font-semibold
          text-slate-900
          dark:text-slate-100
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
        bg-slate-50
        px-2.5
        py-2.5
        text-center
        dark:bg-white/[0.025]
      "
    >
      <p
        className="
          text-[12px]
          font-semibold
          tabular-nums
          text-slate-900
          dark:text-slate-100
        "
      >
        {value}
      </p>

      <p
        className="
          mt-1
          text-[8.5px]
          font-semibold
          uppercase
          tracking-[0.07em]
          text-slate-400
          dark:text-slate-500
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
          text-[9.5px]
          font-semibold
          uppercase
          tracking-[0.07em]
          text-slate-400
          dark:text-slate-500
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
          border-black/[0.07]
          bg-slate-50/60
          transition
          focus-within:border-emerald-500/40
          focus-within:ring-2
          focus-within:ring-emerald-500/[0.08]
          dark:border-white/[0.07]
          dark:bg-white/[0.025]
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
            text-[11.5px]
            font-medium
            text-slate-900
            outline-none
            dark:text-slate-100
          "
        />

        {unit && (
          <span
            className="
              pr-3
              text-[9.5px]
              text-slate-400
              dark:text-slate-500
            "
          >
            {unit}
          </span>
        )}
      </div>
    </label>
  )
}
