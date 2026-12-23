/**
 * Progression sur plusieurs mois : forme et fatigue, volume de course,
 * efficacité (allure à FC égale), FC de repos, VFC, VO2max COROS.
 */

import { HowToRead } from '../guide/HowToRead'

import { useEffect, useState } from 'react'

import { DetailRow } from '../../../components/ui/DetailPanel'
import { LoadingBar } from '../../../components/feedback/OpenCoachLoadingScreen'

import { TrendChart } from './TrendChart'
import {
  fetchTrainingTrends,
  formatPace,
  formatWeek,
  type TrainingTrends,
} from './trendsApi'


const PERIODS = [
  { weeks: 13, label: '3 mois' },
  { weeks: 26, label: '6 mois' },
  { weeks: 52, label: '12 mois' },
  { weeks: 104, label: '2 ans' },
  // 0 : depuis la première sortie (historique importé compris).
  { weeks: 0, label: 'Tout' },
] as const

const CHART_1 = 'var(--oc-chart-1)'
const CHART_2 = 'var(--oc-chart-2)'


function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  return hours ? `${hours} h ${String(rest).padStart(2, '0')}` : `${rest} min`
}


export function LongTermTrends() {
  const [weeks, setWeeks] = useState<number>(26)
  const [data, setData] = useState<TrainingTrends | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    fetchTrainingTrends(weeks)
      .then(result => {
        if (!cancelled) setData(result)
      })
      .catch(reason => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Tendances indisponibles.')
      })
    return () => {
      cancelled = true
    }
  }, [weeks])

  const labels = data?.weeks.map(week => week.week_start) ?? []
  const vo2 = data?.fitness.filter(point => point.vo2max !== null) ?? []
  const lastVo2 = vo2.at(-1)
  const firstVo2 = vo2[0]

  return (
    <section aria-label="Progression sur plusieurs mois" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Progression</h2>
            <HowToRead guide="trends" />
          </div>
          <p className="text-[13px] text-[var(--oc-muted)]">Semaine par semaine</p>
        </div>
        <div role="group" aria-label="Période de progression" className="flex gap-1 rounded-full bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)]">
          {PERIODS.map(period => (
            <button
              key={period.weeks}
              type="button"
              onClick={() => setWeeks(period.weeks)}
              aria-pressed={weeks === period.weeks}
              className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition ${
                weeks === period.weeks
                  ? 'bg-[var(--oc-surface)] text-[var(--oc-text)] shadow-sm ring-1 ring-[var(--oc-border)]'
                  : 'text-[var(--oc-muted)] hover:text-[var(--oc-text)]'
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="px-1 text-[13px] text-[var(--oc-muted)]">{error}</p>}
      {!data && !error && <div className="py-6"><LoadingBar /></div>}

      {data && (
        <>
          {data.summary.length > 0 && (
            <ul className="space-y-1.5 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
              {data.summary.map(item => (
                <li key={item} className="flex gap-2">
                  <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />
                  {item}
                </li>
              ))}
            </ul>
          )}

          <div className="grid gap-3 lg:grid-cols-2">
            <ChartCard
              title="Forme et fatigue"
              hint="Forme de fond (CTL) et fatigue récente (ATL) de COROS, fin de semaine."
              legend={[{ label: 'Forme', color: CHART_1 }, { label: 'Fatigue', color: CHART_2 }]}
            >
              <TrendChart
                weeks={labels}
                ariaLabel="Forme et fatigue par semaine"
                series={[
                  { key: 'ctl', label: 'Forme', values: data.weeks.map(week => week.fitness_ctl), color: CHART_1 },
                  { key: 'atl', label: 'Fatigue', values: data.weeks.map(week => week.fatigue_atl), color: CHART_2 },
                ]}
                format={value => value.toFixed(0)}
              />
            </ChartCard>

            <ChartCard title="Volume de course" hint="Kilomètres de course à pied par semaine.">
              <TrendChart
                weeks={labels}
                kind="bar"
                highlightLast
                average={weeklyAverage(data.weeks.slice(0, -1).map(week => week.running_km))}
                ariaLabel="Kilomètres de course par semaine"
                series={[{ key: 'km', label: 'Distance', values: data.weeks.map(week => week.running_km), color: CHART_1 }]}
                format={value => `${value.toFixed(0)} km`}
                details={index => {
                  const week = data.weeks[index]
                  return [
                    `D+ ${Math.round(week.elevation_gain_m)} m · ${duration(week.running_minutes)} de course`,
                    `${week.sessions} séance${week.sessions > 1 ? 's' : ''} · ${duration(week.total_minutes)} en tout`,
                  ]
                }}
              />
            </ChartCard>

            <ChartCard
              title={`Efficacité : allure à ${data.reference_hr} bpm`}
              hint="Allure sur route ramenée à la même FC. Plus la courbe monte, plus tu es efficace."
            >
              <TrendChart
                weeks={labels}
                invert
                ariaLabel={`Allure à ${data.reference_hr} bpm par semaine`}
                series={[{ key: 'pace', label: 'Allure', values: data.weeks.map(week => week.pace_at_reference_hr), color: CHART_1 }]}
                format={value => `${formatPace(value)}`}
              />
            </ChartCard>

            <ChartCard title="FC de repos" hint="Moyenne de la semaine. Une baisse durable suit souvent la progression.">
              <TrendChart
                weeks={labels}
                ariaLabel="FC de repos par semaine"
                series={[{ key: 'rhr', label: 'FC de repos', values: data.weeks.map(week => week.resting_hr), color: CHART_1 }]}
                format={value => `${value.toFixed(0)}`}
              />
            </ChartCard>

            <ChartCard title="VFC" hint="Variabilité cardiaque nocturne, moyenne de la semaine (ms).">
              <TrendChart
                weeks={labels}
                ariaLabel="VFC par semaine"
                series={[{ key: 'hrv', label: 'VFC', values: data.weeks.map(week => week.hrv), color: CHART_1 }]}
                format={value => `${value.toFixed(0)}`}
              />
            </ChartCard>

            <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
              <h3 className="text-[15px] font-bold text-[var(--oc-text)]">VO2max COROS</h3>
              {lastVo2 ? (
                <>
                  <p className="mt-2 text-[40px] font-extrabold leading-none tracking-[-0.03em] text-[var(--oc-text)]">
                    {lastVo2.vo2max}
                  </p>
                  <p className="mt-2 text-[13px] text-[var(--oc-muted)]">
                    {vo2.length > 1 && firstVo2
                      ? `${firstVo2.vo2max} le ${formatWeek(firstVo2.date)} → ${lastVo2.vo2max} le ${formatWeek(lastVo2.date)}`
                      : `Relevé du ${formatWeek(lastVo2.date)} · l'historique se construit à chaque synchro`}
                  </p>
                  {lastVo2.threshold_pace_seconds_per_km !== null && (
                    <p className="mt-1 text-[13px] text-[var(--oc-muted)]">
                      Allure seuil : {formatPace(lastVo2.threshold_pace_seconds_per_km)} /km
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Pas encore de bilan COROS sur la période.</p>
              )}
            </div>
          </div>

          <DetailRow label="Voir les données en tableau" eyebrow="Progression" title="Semaine par semaine">
            <div className="overflow-x-auto rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
              <table className="w-full min-w-[560px] text-left text-[13px] tabular-nums">
                <thead className="text-[var(--oc-muted)]">
                  <tr>
                    <th className="py-1.5 pr-3 font-medium">Semaine</th>
                    <th className="py-1.5 pr-3 font-medium">Km</th>
                    <th className="py-1.5 pr-3 font-medium">D+</th>
                    <th className="py-1.5 pr-3 font-medium">Forme</th>
                    <th className="py-1.5 pr-3 font-medium">Fatigue</th>
                    <th className="py-1.5 pr-3 font-medium">Allure {data.reference_hr}</th>
                    <th className="py-1.5 pr-3 font-medium">FC repos</th>
                    <th className="py-1.5 font-medium">VFC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--oc-border)] text-[var(--oc-text-secondary)]">
                  {[...data.weeks].reverse().map(week => (
                    <tr key={week.week_start}>
                      <td className="py-1.5 pr-3">{formatWeek(week.week_start)}</td>
                      <td className="py-1.5 pr-3">{week.running_km.toLocaleString('fr-FR')}</td>
                      <td className="py-1.5 pr-3">{Math.round(week.elevation_gain_m)}</td>
                      <td className="py-1.5 pr-3">{week.fitness_ctl ?? '—'}</td>
                      <td className="py-1.5 pr-3">{week.fatigue_atl ?? '—'}</td>
                      <td className="py-1.5 pr-3">{week.pace_at_reference_hr ? formatPace(week.pace_at_reference_hr) : '—'}</td>
                      <td className="py-1.5 pr-3">{week.resting_hr ?? '—'}</td>
                      <td className="py-1.5">{week.hrv ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DetailRow>
        </>
      )}
    </section>
  )
}


function ChartCard({
  title,
  hint,
  legend,
  children,
}: {
  title: string
  hint: string
  legend?: { label: string, color: string }[]
  children: React.ReactNode
}) {
  return (
    <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">{title}</h3>
          <p className="text-[13px] leading-[1.45] text-[var(--oc-muted)]">{hint}</p>
        </div>
        {legend && (
          <div className="flex gap-3 text-[13px] text-[var(--oc-text-secondary)]">
            {legend.map(item => (
              <span key={item.label} className="flex items-center gap-1.5">
                <span className="h-[3px] w-4 rounded-full" style={{ background: item.color }} />
                {item.label}
              </span>
            ))}
          </div>
        )}
      </div>
      {children}
    </div>
  )
}


/** Moyenne des semaines passées (semaine en cours exclue), pour la ligne en pointillés. */
function weeklyAverage(values: (number | null)[]): { value: number, label: string } | undefined {
  const known = values.filter((value): value is number => value !== null)
  if (known.length < 3) return undefined
  const value = known.reduce((total, item) => total + item, 0) / known.length
  return { value, label: `moy. ${Math.round(value)} km` }
}
