import {
  Check,
} from 'lucide-react'

import {
  type SessionExecutionDebrief,
} from '../../../core/training/api'

import {
  getDebriefBadgeClass,
  formatDebriefStatus,
} from './utils'


interface DebriefSectionProps {
  loading: boolean

  debrief:
    SessionExecutionDebrief
    | null
}


export function DebriefSection({
  loading,
  debrief,
}: DebriefSectionProps) {
  if (loading) {
    return (
      <div
        className="
          flex
          items-center
          gap-2
          py-2
          text-[11px]
          text-slate-500
          dark:text-slate-400
        "
      >
        <span
          className="
            size-3.5
            shrink-0
            animate-spin
            rounded-full
            border-2
            border-slate-200
            border-t-emerald-500
            dark:border-white/15
            dark:border-t-emerald-400
          "
          aria-hidden="true"
        />

        Chargement du débriefing…
      </div>
    )
  }


  if (!debrief) {
    return null
  }


  return (
    <div
      className="
        workout-debrief-card
        space-y-3
      "
    >
      <div
        className="
          flex
          items-start
          justify-between
          gap-3
        "
      >
        <div className="min-w-0">
          <p
            className="
              text-[12.5px]
              font-semibold
              leading-5
              text-slate-800
              dark:text-slate-100
            "
          >
            {debrief.objective}
          </p>
        </div>

        <span
          className={[
            (
              'shrink-0 rounded-full border '
              + 'px-2 py-0.5 '
              + 'text-[9px] '
              + 'font-semibold'
            ),
            getDebriefBadgeClass(
              debrief.overallStatus,
            ),
          ].join(' ')}
        >
          {formatDebriefStatus(
            debrief.overallStatus,
          )}
        </span>
      </div>


      <p
        className="
          text-[11.5px]
          leading-5
          text-slate-600
          dark:text-slate-300
        "
      >
        {debrief.debriefing}
      </p>


      {debrief.strengths.length > 0 && (
        <div
          className="
            border-t
            border-black/[0.055]
            pt-2.5
            dark:border-white/[0.06]
          "
        >
          <p
            className="
              text-[9px]
              font-bold
              uppercase
              tracking-[0.08em]
              text-emerald-600
              dark:text-emerald-400
            "
          >
            Points forts
          </p>

          <ul
            className="
              mt-1.5
              space-y-1.5
              text-[11px]
              leading-5
              text-slate-600
              dark:text-slate-300
            "
          >
            {debrief.strengths.map(
              (strength) => (
                <li
                  key={strength}
                  className="
                    flex
                    items-start
                    gap-2
                  "
                >
                  <Check
                    size={13}
                    className="
                      mt-1
                      shrink-0
                      text-emerald-600
                      dark:text-emerald-400
                    "
                  />

                  <span>
                    {strength}
                  </span>
                </li>
              ),
            )}
          </ul>
        </div>
      )}


      {debrief.attentionPoints.length > 0 && (
        <div
          className="
            border-t
            border-black/[0.055]
            pt-2.5
            dark:border-white/[0.06]
          "
        >
          <p
            className="
              text-[9px]
              font-bold
              uppercase
              tracking-[0.08em]
              text-amber-600
              dark:text-amber-400
            "
          >
            Points d&apos;attention
          </p>

          <ul
            className="
              mt-1.5
              space-y-1.5
              text-[11px]
              leading-5
              text-slate-600
              dark:text-slate-300
            "
          >
            {debrief.attentionPoints.map(
              (point) => (
                <li
                  key={point}
                  className="
                    flex
                    items-start
                    gap-2
                  "
                >
                  <span
                    className="
                      mt-[7px]
                      size-1.5
                      shrink-0
                      rounded-full
                      bg-amber-500
                      dark:bg-amber-400
                    "
                  />

                  <span>
                    {point}
                  </span>
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
