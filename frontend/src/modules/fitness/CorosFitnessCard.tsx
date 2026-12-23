import { HowToRead } from '../health/guide/HowToRead'
import { useEffect, useState } from 'react'

import { RingGauge } from '../../components/charts/RingGauge'
import { RunningLevelCard } from './RunningLevelCard'
import {
  fetchCorosFitnessStatus,
  type CorosFitnessStatus,
} from '../../core/integrations'
import {
  formatRaceTime,
  formatRecoveryDelay,
  formatThresholdPace,
  formatVo2maxChange,
  PREDICTION_LABELS,
  recoveryTone,
} from './corosFitness'

const TONE_COLORS = {
  good: 'var(--oc-accent)',
  medium: 'var(--oc-warning)',
  low: 'var(--oc-danger)',
} as const

function Stat({ label, value, hint }: { label: string; value: string; hint?: string | null }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-[var(--oc-muted)]">{label}</p>
      <p className="mt-1 text-[20px] font-bold tabular-nums tracking-[-0.01em] text-[var(--oc-text)]">{value}</p>
      {hint && <p className="text-[13px] text-[var(--oc-muted)]">{hint}</p>}
    </div>
  )
}

export function CorosFitnessCard() {
  const [status, setStatus] = useState<CorosFitnessStatus | null>(null)

  useEffect(() => {
    let mounted = true
    fetchCorosFitnessStatus()
      .then(value => { if (mounted) setStatus(value) })
      .catch(() => { if (mounted) setStatus(null) })
    return () => { mounted = false }
  }, [])

  if (!status || (!status.recovery && !status.fitness)) return null

  const recovery = status.recovery
  const percent = recovery?.recovery_percent ?? null
  const tone = percent != null ? TONE_COLORS[recoveryTone(percent)] : null
  const fitness = status.fitness
  const threshold = formatThresholdPace(fitness?.threshold_pace_seconds_per_km ?? null)
  const predictions = PREDICTION_LABELS.filter(([key]) => fitness?.predictions[key] != null)
  // Montre COROS, ou autre appareil dont les mesures arrivent par Intervals.icu.
  const fromCoros = (recovery?.source ?? 'COROS') === 'COROS' && (fitness?.source ?? 'COROS') === 'COROS'
  const title = fromCoros ? 'Forme COROS' : 'Forme de ta montre'

  return (
    <>
    {fitness?.running_level != null && (
      <RunningLevelCard level={fitness.running_level} zones={fitness.pace_zones ?? []} />
    )}
    <section
      aria-label={title}
      className="mt-3 rounded-2xl border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-bold text-[var(--oc-success)]">{title}</p>
        <HowToRead guide="device_fitness" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-4">
        {percent != null && tone && (
          <div className="flex items-center gap-4">
            <RingGauge value={percent / 100} size={104} stroke={11} sweep={360} color={tone} label={`Récupération ${percent} %`}>
              <span aria-hidden="true" className="text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[var(--oc-text)]">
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

      {predictions.length > 0 && (
        <div className="mt-4 border-t border-[var(--oc-border)] pt-3">
          <p className="text-[13px] font-semibold text-[var(--oc-muted)]">Prédictions de course</p>
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {predictions.map(([key, label]) => (
              <div key={key} className="rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2">
                <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
                <dd className="text-[17px] font-bold tabular-nums tracking-[-0.01em] text-[var(--oc-text)]">{formatRaceTime(fitness!.predictions[key]!)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
    </>
  )
}
