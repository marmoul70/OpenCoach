import { useEffect, useState } from 'react'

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

const TONE_CLASSES = {
  good: { bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
  medium: { bar: 'bg-amber-400', text: 'text-amber-600 dark:text-amber-300' },
  low: { bar: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
} as const

function Stat({ label, value, hint }: { label: string; value: string; hint?: string | null }) {
  return (
    <div>
      <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-white/40">{label}</p>
      <p className="mt-1 text-base font-bold tabular-nums text-slate-800 dark:text-white">{value}</p>
      {hint && <p className="text-[10px] text-slate-400 dark:text-white/40">{hint}</p>}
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
  const tone = percent != null ? TONE_CLASSES[recoveryTone(percent)] : null
  const fitness = status.fitness
  const threshold = formatThresholdPace(fitness?.threshold_pace_seconds_per_km ?? null)
  const predictions = PREDICTION_LABELS.filter(([key]) => fitness?.predictions[key] != null)

  return (
    <section
      aria-label="Forme COROS"
      className="mt-3 rounded-2xl border border-black/[0.07] bg-white p-5 dark:border-white/[0.08] dark:bg-[#141a1e]"
    >
      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-emerald-600 dark:text-emerald-400">Forme COROS</p>

      {percent != null && tone && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-white/60">Récupération</p>
            <p className={`text-2xl font-bold tabular-nums ${tone.text}`}>{percent} %</p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.08]">
            <span className={`block h-full ${tone.bar}`} style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-white/50">
            {recovery?.stale
              ? 'Relevé ancien : la montre n’a pas été synchronisée récemment.'
              : formatRecoveryDelay(recovery?.full_recovery_hours ?? null)}
          </p>
        </div>
      )}

      {fitness && (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {fitness.vo2max != null && <Stat label="VO2max" value={String(fitness.vo2max)} hint={formatVo2maxChange(fitness.vo2max_change_90_days)} />}
          {threshold && <Stat label="Allure seuil" value={threshold} />}
          {fitness.running_level != null && <Stat label="Niveau" value={String(fitness.running_level)} />}
        </div>
      )}

      {predictions.length > 0 && (
        <div className="mt-4 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
          <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-white/40">Prédictions de course</p>
          <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
            {predictions.map(([key, label]) => (
              <div key={key}>
                <dt className="text-[10px] text-slate-400 dark:text-white/40">{label}</dt>
                <dd className="text-xs font-bold tabular-nums text-slate-700 dark:text-white/90">{formatRaceTime(fitness!.predictions[key]!)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  )
}
