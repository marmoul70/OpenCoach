import {
  LoaderCircle,
} from 'lucide-react'

import {
  IntervalsConfigForm,
} from './IntervalsSection/IntervalsConfigForm'

import {
  IntervalsDashboard,
} from './IntervalsSection/IntervalsDashboard'

import {
  IntervalsHero,
} from './IntervalsSection/IntervalsHero'

import {
  useIntervalsConnection,
} from './IntervalsSection/useIntervalsConnection'


export function IntervalsSection() {
  const state =
    useIntervalsConnection()


  if (state.loading) {
    return (
      <div
        className="
          flex
          min-h-[180px]
          items-center
          justify-center
          rounded-[12px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface)]
          dark:border-white/[0.065]
          dark:bg-[var(--oc-surface)]
        "
      >
        <div
          className="
            flex
            items-center
            gap-2
            text-[10.5px]
            text-[var(--oc-muted-soft)]
          "
        >
          <LoaderCircle
            className="
              h-4
              w-4
              animate-spin
              text-emerald-500
            "
          />

          Chargement d’Intervals.icu…
        </div>
      </div>
    )
  }


  return (
    <div
      className="
        overflow-hidden
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        dark:border-white/[0.065]
        dark:bg-[var(--oc-surface)]
      "
    >

      {/* SERVICE HERO */}

      <IntervalsHero state={state} />


      {state.editing ? (

        /* CONFIGURATION */

        <IntervalsConfigForm state={state} />

      ) : (

        /* SERVICE DASHBOARD */

        <IntervalsDashboard state={state} />
      )}
    </div>
  )
}
