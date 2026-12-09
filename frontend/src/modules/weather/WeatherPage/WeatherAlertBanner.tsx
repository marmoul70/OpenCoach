/**
 * Vigilances météo du jour : une ligne par type d'alerte (neige, pluie…)
 * avec toutes ses périodes, au lieu d'une alerte par créneau.
 */

import { AlertTriangle, ShieldCheck } from 'lucide-react'

import { formatAlertPeriods, groupWeatherAlerts, type WeatherAlert } from '../alerts'

export function WeatherAlertBanner({ alerts }: { alerts: WeatherAlert[] }) {
  const groups = groupWeatherAlerts(alerts)

  if (groups.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-[11px] border border-[var(--oc-success)]/30 bg-[var(--oc-success-soft)] px-3.5 py-2.5 text-[13px] text-[var(--oc-success)]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
        Aucune vigilance météo actuellement
      </div>
    )
  }

  const danger = groups[0].severity === 'danger'
  const tone = danger
    ? 'border-rose-500/15 bg-rose-500/[0.04] dark:border-rose-400/15 dark:bg-rose-400/[0.04]'
    : 'border-amber-500/15 bg-amber-500/[0.04] dark:border-amber-400/15 dark:bg-amber-400/[0.04]'
  const iconTone = danger ? 'text-rose-500 dark:text-rose-400' : 'text-amber-500 dark:text-amber-400'

  return (
    <section className={`rounded-[13px] border px-4 py-3.5 ${tone}`} aria-label="Vigilances météo">
      <div className="flex items-start gap-3">
        <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} strokeWidth={1.9} />
        <ul className="min-w-0 flex-1 space-y-2">
          {groups.map(group => {
            const periods = formatAlertPeriods(group.periods)
            return (
              <li key={group.type}>
                <p className="text-[13px] font-semibold text-[var(--oc-text)]">
                  {group.title}
                  {periods && <span className="font-normal text-[var(--oc-muted)]"> · {periods}</span>}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--oc-muted)]">{group.message}</p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
