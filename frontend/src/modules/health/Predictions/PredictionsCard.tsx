/**
 * « Tes temps prédits » : les prédictions de la montre (5 km, 10 km, semi, marathon) jour par jour.
 * Une distance à la fois sur la courbe (échelles trop différentes), plus rapide = plus haut.
 */

import { MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

import { HowToRead } from '../guide/HowToRead'
import { TrendChart } from '../LongTermTrends/TrendChart'
import { changeText, chartDomain, isProgress, raceTime, summaries } from './predictions'
import { fetchRacePredictions, type PredictionKey, type RacePredictions } from './predictionsApi'
import { SkeletonCard } from '../../../components/feedback/Skeletons'
import { useRemembered } from '../../../core/cache/remembered'

function fullDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function PredictionsCard() {
  const [data, setData] = useRemembered<RacePredictions | null | undefined>('predictions', undefined)
  const [selected, setSelected] = useState<PredictionKey>('10k')

  useEffect(() => {
    let active = true
    fetchRacePredictions()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (data === undefined) return <SkeletonCard lines={1} block="h-40" />
  if (!data || data.points.length === 0) return null
  const items = summaries(data.points)
  const shown = items.find(item => item.key === selected) ?? items[0]
  const points = data.points.filter(point => point[shown.key] != null)
  const first = data.points[0].day

  return (
    <section aria-label="Tes temps prédits" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tes temps prédits</h2>
        <HowToRead guide="predictions" />
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        Ce que ta montre pense que tu courrais aujourd’hui, relevé chaque jour depuis le {fullDate(first)}.
      </p>

      {data.message && (
        <p className="mt-3 flex items-start gap-2 rounded-[14px] bg-[var(--oc-accent-soft)] px-3 py-2.5 text-[14px] text-[var(--oc-text)]">
          <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          {data.message}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 min-[520px]:grid-cols-4" role="group" aria-label="Distance">
        {items.map(item => {
          const active = item.key === shown.key
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => setSelected(item.key)}
              className={`min-w-0 rounded-[14px] border p-3 text-left transition ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}
            >
              <span className="block text-[13px] text-[var(--oc-muted)]">{item.label}</span>
              <span className="block text-[19px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{raceTime(item.current)}</span>
              {item.change != null && (
                <span className={`block text-[13px] tabular-nums ${isProgress(item.key, item.change) ? 'font-semibold text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
                  {changeText(item.change)}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {points.length > 1 ? (
        <div className="mt-4">
          <TrendChart
            weeks={points.map(point => point.day)}
            ariaLabel={`Temps prédit sur ${shown.label}, jour par jour`}
            series={[{ key: shown.key, label: shown.label, values: points.map(point => point[shown.key] as number), color: 'var(--oc-chart-1)' }]}
            format={raceTime}
            pointTitle={fullDate}
            domain={chartDomain(shown.key, points.map(point => point[shown.key] as number))}
            invert
            irregular
          />
        </div>
      ) : (
        <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">La courbe apparaîtra dès le deuxième relevé.</p>
      )}
    </section>
  )
}
