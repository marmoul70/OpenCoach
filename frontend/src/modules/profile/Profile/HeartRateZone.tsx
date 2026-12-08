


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
    Z1: 'bg-[var(--oc-zone-1)]',
    Z2: 'bg-[var(--oc-zone-2)]',
    Z3: 'bg-[var(--oc-zone-3)]',
    Z4: 'bg-[var(--oc-zone-4)]',
    Z5: 'bg-[var(--oc-zone-5)]',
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
          text-[13px]
          font-bold
          text-[var(--oc-accent)]
         
        "
      >
        {zone}
      </span>

      <span
        className="
          truncate
          text-[13px]
          font-medium
          text-[var(--oc-muted)]
         
        "
      >
        {label}
      </span>

      <div
        className="
          h-[4px]
          overflow-hidden
          rounded-full
          bg-[var(--oc-surface-muted)]
         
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
            border-[var(--oc-border)]
            bg-[var(--oc-surface-muted)]
           
           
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
              text-[13px]
              font-semibold
              text-[var(--oc-text)]
              outline-none
             
            "
          />

          <span
            className="
              px-1.5
              text-[8.5px]
              text-[var(--oc-muted)]
            "
          >
            bpm
          </span>
        </div>
      ) : (
        <p
          className="
            text-right
            text-[13px]
            font-semibold
            tabular-nums
            text-[var(--oc-text-secondary)]
           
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
