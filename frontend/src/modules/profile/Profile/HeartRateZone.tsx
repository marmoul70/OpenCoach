


export function HeartRateZone({
  zone,
  label,
  value,
  editing,
  onChange,
}: {
  zone: string
  label: string
  value: string
  editing: boolean
  onChange: (
    value: string,
  ) => void
}) {
  const zoneBarColor = {
    Z1: 'bg-blue-500',
    Z2: 'bg-emerald-500',
    Z3: 'bg-yellow-400',
    Z4: 'bg-orange-500',
    Z5: 'bg-red-500',
  }[
    zone as
      | 'Z1'
      | 'Z2'
      | 'Z3'
      | 'Z4'
      | 'Z5'
  ] ?? 'bg-slate-400'

  const numericValue =
    Number(value)

  const progress =
    Number.isFinite(
      numericValue,
    )
      ? Math.min(
          100,
          Math.max(
            15,
            (
              numericValue
              / 220
            ) * 100,
          ),
        )
      : 15

  return (
    <div
      className="
        grid
        grid-cols-[34px_92px_1fr_74px]
        items-center
        gap-2
        sm:grid-cols-[38px_130px_1fr_90px]
      "
    >
      <span
        className="
          text-[10px]
          font-bold
          text-emerald-600
          dark:text-emerald-400
        "
      >
        {zone}
      </span>

      <span
        className="
          truncate
          text-[10px]
          font-medium
          text-slate-500
          dark:text-slate-400
        "
      >
        {label}
      </span>

      <div
        className="
          h-[4px]
          overflow-hidden
          rounded-full
          bg-slate-100
          dark:bg-white/[0.055]
        "
      >
        <div
          className={[
            'h-full rounded-full',
            zoneBarColor,
          ].join(' ')}
          style={{
            width:
              `${progress}%`,
          }}
        />
      </div>

      {editing ? (
        <div
          className="
            flex
            h-8
            items-center
            rounded-[8px]
            border
            border-black/[0.07]
            bg-slate-50
            dark:border-white/[0.07]
            dark:bg-white/[0.025]
          "
        >
          <input
            type="number"
            min="30"
            max="230"
            step="1"
            value={value}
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
              pl-2
              text-right
              text-[10.5px]
              font-semibold
              text-slate-800
              outline-none
              dark:text-slate-200
            "
          />

          <span
            className="
              px-1.5
              text-[8.5px]
              text-slate-400
            "
          >
            bpm
          </span>
        </div>
      ) : (
        <p
          className="
            text-right
            text-[10.5px]
            font-semibold
            tabular-nums
            text-slate-700
            dark:text-slate-300
          "
        >
          {
            value
              ? `${value} bpm`
              : '—'
          }
        </p>
      )}
    </div>
  )
}
