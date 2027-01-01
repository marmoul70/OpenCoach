import { HowToRead } from '../health/guide/HowToRead'
import { useEffect } from 'react'

import { RingGauge } from '../../components/charts/RingGauge'
import { RunningLevelCard } from './RunningLevelCard'
import { OUT_TEXT } from '../../components/ui/indicatorTone'
import {
  fetchCorosFitnessStatus,
  type CorosFitnessStatus,
} from '../../core/integrations'
import {
  formatRecoveryDelay,
  formatThresholdPace,
  formatVo2maxChange,
} from './corosFitness'
import { SkeletonCard } from '../../components/feedback/Skeletons'
import { useRemembered } from '../../core/cache/remembered'

/** Sous ce seuil, la récupération pèse sur la note du jour (`thresholds.toml`, comme « Forme du jour »). */
const RECOVERY_LOW = 50

function Stat({ label, value, hint }: { label: string; value: string; hint?: string | null }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-[var(--oc-muted)]">{label}</p>
      <p className="mt-1 text-[20px] font-bold tabular-nums tracking-[-0.01em] text-[var(--oc-text)]">{value}</p>
      {hint && <p className="text-[13px] text-[var(--oc-muted)]">{hint}</p>}
    </div>
  )
}

/**
 * `show="device"` (Forme) : récupération, VO2max et seuil de la montre ;
 * `show="level"` (Progression) : le niveau de course à pied et les zones d'allure.
 */
export function CorosFitnessCard({ show = 'device' }: { show?: 'device' | 'level' }) {
  const [status, setStatus] = useRemembered<CorosFitnessStatus | null | undefined>('watch-fitness', undefined)

  useEffect(() => {
    let mounted = true
    fetchCorosFitnessStatus()
      .then(value => { if (mounted) setStatus(value) })
      .catch(() => { if (mounted) setStatus(null) })
    return () => { mounted = false }
  }, [setStatus])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (status === undefined) return <SkeletonCard lines={show === 'level' ? 4 : 2} block={show === 'level' ? 'h-32' : 'h-24'} />
  if (!status || (!status.recovery && !status.fitness)) return null
  if (show === 'level') {
    const level = status.fitness?.running_level
    return level != null ? <RunningLevelCard level={level} zones={status.fitness?.pace_zones ?? []} /> : null
  }

  const recovery = status.recovery
  const percent = recovery?.recovery_percent ?? null
  const lowRecovery = percent != null && percent < RECOVERY_LOW
  const tone = percent != null ? (lowRecovery ? 'var(--oc-warning)' : 'var(--oc-accent)') : null
  const fitness = status.fitness
  const threshold = formatThresholdPace(fitness?.threshold_pace_seconds_per_km ?? null)
  // Montre COROS, ou autre appareil dont les mesures arrivent par Intervals.icu.
  const fromCoros = (recovery?.source ?? 'COROS') === 'COROS' && (fitness?.source ?? 'COROS') === 'COROS'
  const title = fromCoros ? 'Forme COROS' : 'Forme de ta montre'

  return (
    <>
    <section
      aria-label={title}
      className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-bold text-[var(--oc-success)]">{title}</p>
        <HowToRead guide="device_fitness" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-4">
        {percent != null && tone && (
          <div className="flex items-center gap-4">
            <RingGauge value={percent / 100} size={104} stroke={11} sweep={360} color={tone} label={`Récupération ${percent} %`}>
              <span aria-hidden="true" className={`text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${lowRecovery ? OUT_TEXT : 'text-[var(--oc-text)]'}`}>
                {percent}<span className="text-[14px] font-bold text-[var(--oc-muted)]"> %</span>
              </span>
            </RingGauge>
            <div className="max-w-[12rem]">
              <p className="text-[13px] font-semibold text-[var(--oc-muted)]">Récupération</p>
              <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">
                {recovery?.stale
                  ? 'Relevé ancien : la montre n’a pas été synchronisée récemment.'
                  : formatRecoveryDelay(recovery?.full_recovery_hours ?? null)}
              </p>
            </div>
          </div>
        )}

        {fitness && (
          <div className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:min-w-[16rem] sm:flex-1">
            {fitness.vo2max != null && <Stat label="VO2max" value={String(fitness.vo2max)} hint={formatVo2maxChange(fitness.vo2max_change_90_days)} />}
            {threshold && <Stat label="Allure seuil" value={threshold} />}
          </div>
        )}
      </div>

    </section>
    </>
  )
}
