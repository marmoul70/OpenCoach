import {
  MoveRight,
} from 'lucide-react'

import {
  type ReplanningOption,
} from '../../../core/checkin'

import {
  getReplanningIcon,
  getReplanningActionLabel,
  getRiskLabel,
  getRiskBadgeClass,
  formatReschedulingDate,
} from './utils'


export function ReplanningOptionButton({
  option,
  disabled,
  onClick,
}: {
  option: ReplanningOption
  disabled: boolean
  onClick: () => void
}) {
  const recommended =
    option.recommended

  const session =
    option.session

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        (
          'relative flex w-full items-center gap-3 '
          + 'rounded-[10px] border px-3 py-3 '
          + 'text-left outline-none transition '
          + 'disabled:cursor-not-allowed '
          + 'disabled:opacity-50'
        ),
        recommended
          ? (
              'border-emerald-500/20 '
              + 'bg-emerald-500/[0.055] '
              + 'hover:border-emerald-500/30 '
              + 'hover:bg-emerald-500/[0.09] '
              + 'dark:border-emerald-400/20 '
              + 'dark:bg-emerald-400/[0.045] '
              + 'dark:hover:bg-emerald-400/[0.08]'
            )
          : (
              'border-black/[0.06] '
              + 'bg-white/70 '
              + 'hover:border-black/[0.10] '
              + 'hover:bg-slate-50 '
              + 'dark:border-white/[0.07] '
              + 'dark:bg-white/[0.02] '
              + 'dark:hover:border-white/[0.11] '
              + 'dark:hover:bg-white/[0.045]'
            ),
      ].join(' ')}
    >
      <div
        className={[
          (
            'flex size-8 shrink-0 items-center '
            + 'justify-center rounded-[8px]'
          ),
          recommended
            ? (
                'bg-emerald-500/[0.10] '
                + 'text-emerald-600 '
                + 'dark:bg-emerald-400/[0.10] '
                + 'dark:text-emerald-300'
              )
            : (
                'bg-slate-100 text-slate-400 '
                + 'dark:bg-white/[0.04] '
                + 'dark:text-slate-500'
              ),
        ].join(' ')}
      >
        {getReplanningIcon(
          option.action,
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="
              text-[11.5px]
              font-semibold
              text-slate-800
              dark:text-slate-100
            "
          >
            {getReplanningActionLabel(
              option.action,
            )}
          </span>

          {recommended && (
            <span
              className="
                inline-flex
                items-center
                rounded-full
                border
                border-emerald-500/15
                bg-emerald-500/[0.08]
                px-2
                py-0.5
                text-[8.5px]
                font-bold
                uppercase
                tracking-[0.055em]
                text-emerald-700
                dark:border-emerald-400/15
                dark:bg-emerald-400/[0.08]
                dark:text-emerald-300
              "
            >
              Conseil OpenCoach
            </span>
          )}

          <span
            className={[
              (
                'inline-flex items-center rounded-full '
                + 'border px-2 py-0.5 '
                + 'text-[8.5px] font-semibold'
              ),
              getRiskBadgeClass(
                option.risk,
              ),
            ].join(' ')}
          >
            {getRiskLabel(
              option.risk,
            )}
          </span>
        </div>

        <p
          className="
            mt-1
            text-[9.5px]
            text-slate-400
            dark:text-slate-500
          "
        >
          {option.target_date
            ? formatReschedulingDate(
                option.target_date,
              )
            : 'Aucun report'}
          {session
            ? (
                ` · ${session.duration_minutes} min`
              )
            : ''}
        </p>

        {(
          option.action
          === 'move_adapted'
          && session
        ) && (
          <p
            className="
              mt-1
              text-[9.5px]
              leading-relaxed
              text-slate-500
              dark:text-slate-400
            "
          >
            {session.title}
          </p>
        )}
      </div>

      <MoveRight
        className="
          h-4
          w-4
          shrink-0
          text-slate-300
          transition
          dark:text-slate-600
        "
        strokeWidth={1.8}
      />
    </button>
  )
}
