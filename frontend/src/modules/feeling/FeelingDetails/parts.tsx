import {
  Star,
} from 'lucide-react'

import {
  type ReplanningOption,
  type ReplanningProposal,
} from '../../../core/checkin'

import {
  RatingIcons,
} from '../RatingIcons'

import {
  formatReplanningIntensity,
} from './utils'

import {
  ReplanningOptionButton,
} from './ReplanningOptionButton'


export function ReplanningProposalCard({
  proposal,
  saving,
  onChoose,
}: {
  proposal: ReplanningProposal
  saving: boolean
  onChoose: (
    option: ReplanningOption,
  ) => void
}) {
  return (
    <article
      className="
        rounded-[12px]
        border
        border-black/[0.06]
        bg-white/80
        p-3.5
        shadow-[0_1px_2px_rgba(15,23,42,0.02)]
        dark:border-white/[0.07]
        dark:bg-[#171d21]
        dark:shadow-none
      "
    >
      <div>
        <p
          className="
            text-[12px]
            font-semibold
            text-slate-800
            dark:text-slate-100
          "
        >
          {proposal.source_session.title}
        </p>

        <p
          className="
            mt-1
            text-[9.5px]
            font-medium
            text-slate-400
            dark:text-slate-500
          "
        >
          {proposal.source_session.duration_minutes} min
          {' · '}
          {formatReplanningIntensity(
            proposal.source_session.intensity,
          )}
        </p>
      </div>

      <div className="mt-3 grid gap-2">
        {proposal.options.map(
          (option) => (
            <ReplanningOptionButton
              key={
                (
                  option.action
                  + ':'
                  + (
                    option.target_date
                    ?? 'none'
                  )
                )
              }
              option={option}
              disabled={saving}
              onClick={() => {
                onChoose(
                  option,
                )
              }}
            />
          ),
        )}
      </div>
    </article>
  )
}


export function RatingPicker({
  icon: Icon,
  label,
  description,
  value,
  onChange,
}: {
  icon: typeof Star
  label: string
  description: string
  value: number
  onChange: (
    value: number,
  ) => void
}) {
  return (
    <section
      className="
        rounded-[11px]
        border
        border-black/[0.06]
        p-3
        dark:border-white/[0.07]
      "
    >
      <div className="flex items-center gap-2">
        <Icon
          className={
            label === 'Énergie'
              ? (
                  'h-4 w-4 '
                  + 'text-emerald-500 '
                  + 'dark:text-emerald-400'
                )
              : (
                  'h-4 w-4 '
                  + 'text-rose-500 '
                  + 'dark:text-rose-400'
                )
          }
          strokeWidth={1.8}
        />

        <div>
          <h3 className="text-sm font-semibold">
            {label}
          </h3>

          <p
            className="
              text-[10px]
              leading-relaxed
              text-slate-400
              dark:text-slate-500
            "
          >
            {description}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <RatingIcons
          kind={
            label === 'Énergie'
              ? 'energy'
              : 'comfort'
          }
          value={value}
          interactive
          size="md"
          onChange={onChange}
        />
      </div>
    </section>
  )
}
