import {
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react'

import type {
  WeatherAlert,
} from '../alerts'

import {
  formatAlertRange,
} from './utils'


export function WeatherAlertBanner({
  alerts,
}: {
  alerts: WeatherAlert[]
}) {
  if (alerts.length === 0) {
    return (
      <div
        className="
          flex
          items-center
          gap-2
          rounded-[11px]
          border
          border-emerald-500/10
          bg-emerald-500/[0.025]
          px-3.5
          py-2.5
          text-[9.5px]
          text-emerald-700
          dark:border-emerald-400/10
          dark:bg-emerald-400/[0.025]
          dark:text-emerald-300
        "
      >
        <ShieldCheck
          className="
            h-3.5
            w-3.5
            shrink-0
          "
          strokeWidth={1.9}
        />

        Aucune vigilance météo actuellement
      </div>
    )
  }


  const primary =
    alerts[0]

  const tone =
    primary.severity === 'danger'
      ? (
          'border-rose-500/15 '
          + 'bg-rose-500/[0.04] '
          + 'dark:border-rose-400/15 '
          + 'dark:bg-rose-400/[0.04]'
        )
      : (
          'border-amber-500/15 '
          + 'bg-amber-500/[0.04] '
          + 'dark:border-amber-400/15 '
          + 'dark:bg-amber-400/[0.04]'
        )

  const iconTone =
    primary.severity === 'danger'
      ? (
          'text-rose-500 '
          + 'dark:text-rose-400'
        )
      : (
          'text-amber-500 '
          + 'dark:text-amber-400'
        )

  return (
    <section
      className={[
        (
          'rounded-[13px] '
          + 'border '
          + 'px-4 '
          + 'py-3.5'
        ),
        tone,
      ].join(' ')}
    >
      <div
        className="
          flex
          items-start
          gap-3
        "
      >
        <AlertTriangle
          className={[
            (
              'mt-0.5 '
              + 'h-4 '
              + 'w-4 '
              + 'shrink-0'
            ),
            iconTone,
          ].join(' ')}
          strokeWidth={1.9}
        />

        <div className="min-w-0 flex-1">
          <div
            className="
              flex
              flex-wrap
              items-center
              gap-x-3
              gap-y-1
            "
          >
            <p
              className="
                text-[10.5px]
                font-semibold
                text-slate-800
                dark:text-slate-100
              "
            >
              {primary.title}
            </p>

            {primary.time && (
              <span
                className="
                  text-[8.5px]
                  text-slate-400
                  dark:text-slate-500
                "
              >
                {formatAlertRange(
                  primary,
                )}
              </span>
            )}
          </div>

          <p
            className="
              mt-1
              text-[9.5px]
              leading-relaxed
              text-slate-500
              dark:text-slate-400
            "
          >
            {primary.message}
          </p>

          {alerts.length > 1 && (
            <p
              className="
                mt-1.5
                text-[8.5px]
                font-medium
                text-slate-400
                dark:text-slate-500
              "
            >
              + {alerts.length - 1}
              {' '}
              autre
              {alerts.length > 2 ? 's' : ''}
              {' '}
              alerte
              {alerts.length > 2 ? 's' : ''}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
