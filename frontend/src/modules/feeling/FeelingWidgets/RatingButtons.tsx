import {
  Heart,
  Star,
} from 'lucide-react'


export function RatingButtons({
  value,
  disabled,
  variant,
  onChange,
}: {
  value: number
  disabled: boolean
  variant: 'energy' | 'pain'
  onChange: (
    value: number,
  ) => void
}) {
  const Icon =
    variant === 'energy'
      ? Heart
      : Star

  const labels =
    variant === 'energy'
      ? [
          'Épuisé',
          'Fatigué',
          'Correct',
          'Bien',
          'Très frais',
        ]
      : [
          'Très gêné',
          'Gêné',
          'Moyen',
          'Bien',
          'Aucune gêne',
        ]

  const currentLabel =
    labels[
      Math.max(
        0,
        Math.min(
          4,
          value - 1,
        ),
      )
    ]

  return (
    <div>
      <div
        className="
          grid
          grid-cols-5
          gap-1.5
        "
      >
        {[
          1,
          2,
          3,
          4,
          5,
        ].map(
          rating => {
            const active =
              rating <= value

            return (
              <button
                key={rating}
                type="button"
                disabled={disabled}
                aria-label={
                  `${rating} sur 5`
                }
                onClick={() => {
                  onChange(rating)
                }}
                className={[
                  (
                    'flex h-10 '
                    + 'items-center '
                    + 'justify-center '
                    + 'rounded-[9px] '
                    + 'border '
                    + 'transition '
                    + 'disabled:opacity-40'
                  ),
                  active
                    ? (
                        variant === 'energy'
                          ? (
                              'border-rose-300/25 '
                              + 'bg-rose-300/[0.08]'
                            )
                          : (
                              'border-emerald-500/25 '
                              + 'bg-emerald-500/[0.08]'
                            )
                      )
                    : (
                        'border-black/[0.055] '
                        + 'bg-slate-50 '
                        + 'hover:border-black/[0.10] '
                        + 'hover:bg-slate-100/70 '
                        + 'dark:border-white/[0.055] '
                        + 'dark:bg-white/[0.015] '
                        + 'dark:hover:border-white/[0.10] '
                        + 'dark:hover:bg-white/[0.035]'
                      ),
                ].join(' ')}
              >
                <Icon
                  className={[
                    (
                      'h-5 w-5 '
                      + 'transition-all'
                    ),
                    active
                      ? (
                          variant === 'energy'
                            ? (
                                'fill-rose-300 '
                                + 'text-rose-300 '
                                + 'dark:fill-rose-400/80 '
                                + 'dark:text-rose-400/80'
                              )
                            : (
                                'fill-emerald-500 '
                                + 'text-emerald-500 '
                                + 'dark:fill-emerald-400 '
                                + 'dark:text-emerald-400'
                              )
                        )
                      : (
                          'fill-transparent '
                          + 'text-slate-300 '
                          + 'dark:text-slate-600'
                        ),
                  ].join(' ')}
                  strokeWidth={2}
                />
              </button>
            )
          },
        )}
      </div>

      <div
        className="
          mt-2.5
          flex
          items-center
          justify-between
          gap-3
        "
      >
        <span
          className="
            text-[10px]
            font-semibold
            text-slate-700
            dark:text-slate-300
          "
        >
          {currentLabel}
        </span>

        <span
          className="
            text-[9px]
            font-medium
            tabular-nums
            text-slate-400
            dark:text-slate-500
          "
        >
          {value}/5
        </span>
      </div>
    </div>
  )
}
