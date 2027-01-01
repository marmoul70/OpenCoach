/**
 * « Récupération après l'effort » : de combien la FC redescend dans les deux
 * minutes qui suivent l'arrêt, sortie après sortie. Plus c'est haut, mieux on récupère.
 */

import { HowToRead } from '../guide/HowToRead'

import { MessageCircle } from 'lucide-react'
import { useEffect } from 'react'

import { TrendChart } from '../LongTermTrends/TrendChart'
import { noteBox } from '../../../components/ui/indicatorTone'
import { fetchRecoveryHeartRate, type RecoveryHeartRate } from './recoveryHeartRateApi'
import { useRemembered } from '../../../core/cache/remembered'

const SHOWN = 30

function bpm(value: number): string {
  return `${Math.round(value)} bpm`
}

function fullDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function RecoveryHeartRateCard() {
  const [data, setData] = useRemembered<RecoveryHeartRate | null>('recovery-heart-rate', null)

  useEffect(() => {
    let active = true
    fetchRecoveryHeartRate()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  if (!data) return null
  const readings = data.readings.slice(-SHOWN)
  const slower = data.trend === 'slower'
  const note = noteBox(slower)

  return (
    <section aria-label="Récupération après l’effort" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Récupération après l’effort</h2>
        <HowToRead guide="recovery_hr" />
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        De combien ton cœur redescend dans les deux minutes après l’arrêt, relevé par ta montre. Plus c’est haut, mieux tu récupères.
      </p>

      {data.message ? (
        <p className={`mt-3 flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[14px] text-[var(--oc-text)] ${note.box}`}>
          <MessageCircle className={`mt-0.5 h-4 w-4 shrink-0 ${note.icon}`} aria-hidden="true" />
          {data.message}
        </p>
      ) : (
        <p className="mt-3 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">
          Le relevé commence avec tes prochaines sorties : il en faut 3 sur 10 jours et 6 avant pour te comparer à ton habitude.
        </p>
      )}

      {readings.length >= 3 && (
        <div className="mt-4">
          <TrendChart
            weeks={readings.map(reading => reading.day)}
            ariaLabel="Baisse de ta FC en deux minutes après chaque sortie"
            series={[{ key: 'drop', label: 'Baisse', values: readings.map(reading => reading.drop_bpm), color: slower ? 'var(--oc-warning)' : 'var(--oc-chart-1)' }]}
            format={bpm}
            pointTitle={fullDate}
            irregular
            details={index => {
              const { start_bpm, two_min_bpm } = readings[index]
              return [`${start_bpm} → ${two_min_bpm} bpm`]
            }}
          />
          <p className="mt-2 text-[13px] text-[var(--oc-muted)]">
            {readings.length} dernières sorties mesurées. Les arrêts sous 110 bpm sont écartés.
          </p>
        </div>
      )}
    </section>
  )
}
