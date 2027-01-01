/** Les trois nuits avant l'objectif principal : durée visée, coucher de la veille, sommeil mesuré par la montre. */

import { Moon } from 'lucide-react'
import { useEffect } from 'react'

import { fetchRaceSleep, type RaceSleep } from '../raceMealsApi'
import { useRemembered } from '../../../core/cache/remembered'

function hoursText(minutes: number): string {
  const whole = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${whole} h ${String(rest).padStart(2, '0')}` : `${whole} h`
}

function clock(value: string): string {
  const [hours, minutes] = value.split(':')
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`
}

export function RaceSleepCard({ raceId }: { raceId: string }) {
  const [sleep, setSleep] = useRemembered<RaceSleep | null>(`race-sleep:${raceId}`, null)
  useEffect(() => {
    let active = true
    fetchRaceSleep(raceId).then(value => { if (active) setSleep(value) }).catch(() => undefined)
    return () => { active = false }
  }, [raceId, setSleep])
  if (!sleep) return null

  return (
    <section className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <h2 className="flex items-center gap-2 text-[17px] font-bold text-[var(--oc-text)]">
        <Moon className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" />
        Tes trois dernières nuits
      </h2>
      <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">
        {sleep.usual_measured
          ? `Tu dors ${hoursText(sleep.usual_minutes)} d’habitude d’après ta montre.`
          : `Pas assez de nuits mesurées : le coach part de ${hoursText(sleep.usual_minutes)}.`}
        {' '}Dormir un peu plus les nuits d’avant compte plus que la dernière.
      </p>
      <ul className="mt-3 space-y-2">
        {sleep.nights.map(night => (
          <li key={night.morning} className="rounded-[12px] bg-[var(--oc-surface-muted)] p-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-semibold text-[var(--oc-text)]">{night.label}</span>
              <span className="shrink-0 text-[14px] tabular-nums text-[var(--oc-text)]">
                {night.bedtime ? `Coucher ${clock(night.bedtime)}` : `Vise ${hoursText(night.target_minutes)}`}
              </span>
            </div>
            <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">{night.advice}</p>
            {night.measured_minutes != null && (
              <p className="mt-1 text-[13px] font-semibold text-[var(--oc-text-secondary)]">
                Dormi : {hoursText(night.measured_minutes)}{night.score != null ? ` · score ${Math.round(night.score)} %` : ''}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
