/**
 * Bilan de saison : l'année en chiffres, la régularité, les records,
 * les courses terminées et les conseils du coach pour la suite.
 */

import { CardWatermark } from '../../components/ui/CardWatermark'
import { useEffect, useState } from 'react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { MonthlyVolumeChart } from './MonthlyVolumeChart'
import {
  fetchSeasonReview,
  formatDay,
  formatHours,
  formatNumber,
  type SeasonReview,
} from './seasonApi'

const SHELL = 'mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10'
const CARD = 'rounded-[16px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5'
const TITLE = 'text-[17px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)]'

export function SeasonReviewPage() {
  const [year, setYear] = useState<number | undefined>(undefined)
  const [review, setReview] = useState<SeasonReview | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setError(null)
    fetchSeasonReview(year)
      .then(result => { if (active) setReview(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Chargement impossible.') })
    return () => { active = false }
  }, [year])

  const totals = review?.totals
  const stats = totals ? [
    { label: 'Distance', value: `${formatNumber(totals.distance_km)} km`, previous: review.previous?.distance_km, current: totals.distance_km },
    { label: 'Dénivelé', value: `${formatNumber(totals.elevation_gain_m)} m`, previous: review.previous?.elevation_gain_m, current: totals.elevation_gain_m },
    { label: 'Temps', value: formatHours(totals.minutes), previous: review.previous?.minutes, current: totals.minutes },
    { label: 'Sorties', value: String(totals.count), previous: review.previous?.count, current: totals.count },
  ] : []

  return (
    <main className={SHELL}>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 lg:mb-7">
        <div>
          <p className="text-[15px] font-medium text-[var(--oc-muted)]">Forme</p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">
            Bilan de saison
          </h1>
        </div>
        {review && review.available_years.length > 1 && (
          <label className="flex items-center gap-2 text-[14px] text-[var(--oc-muted)]">
            Saison
            <select
              value={review.year}
              onChange={event => setYear(Number(event.target.value))}
              className="rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-1.5 text-[14px] font-semibold text-[var(--oc-text)]"
            >
              {review.available_years.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        )}
      </header>

      {error && <p className="text-[14px] text-[var(--oc-danger)]">{error}</p>}
      {!review && !error && <LoadingBar />}

      {review && (
        <div className="space-y-4">
          <p className="text-[17px] font-semibold leading-[1.45] text-[var(--oc-text)]">{review.headline}</p>

          {totals && totals.count > 0 && (
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {stats.map(stat => (
                <div key={stat.label} className={CARD}>
                  <p className="text-[13px] font-medium text-[var(--oc-muted)]">{stat.label}</p>
                  <p className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)]">{stat.value}</p>
                  {stat.previous ? (
                    <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">{evolution(stat.current, stat.previous)} vs {review.year - 1}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          {totals && totals.count > 0 && (
            <section className={CARD} aria-label="Volume par mois">
              <h2 className={TITLE}>Mois par mois</h2>
              <MonthlyVolumeChart months={review.months} />
            </section>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {review.highlights.length > 0 && (
              <section className={`oc-watermarked ${CARD}`}>
                <CardWatermark variant="strata" />
                <h2 className={TITLE}>Ce qu’il faut retenir</h2>
                <ul className="mt-2 space-y-1.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
                  {review.highlights.map(item => <li key={item}>{item}</li>)}
                </ul>
              </section>
            )}
            <section className={CARD}>
              <h2 className={TITLE}>Pour la saison prochaine</h2>
              <ul className="mt-2 space-y-1.5 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
                {review.advice.map(item => <li key={item}>{item}</li>)}
              </ul>
            </section>
          </div>

          {review.records.length > 0 && (
            <section className={CARD}>
              <h2 className={TITLE}>Records de l’année</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {review.records.map(record => (
                  <li key={record.label} className="rounded-[12px] bg-[var(--oc-accent-soft)] px-3 py-2.5">
                    <p className="text-[13px] font-medium text-[var(--oc-accent)]">{record.label}</p>
                    <p className="text-[20px] font-extrabold text-[var(--oc-text)]">{record.value}</p>
                    <p className="text-[13px] text-[var(--oc-muted)]">{record.name} · {formatDay(record.day)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {review.races.length > 0 && (
            <section className={CARD}>
              <h2 className={TITLE}>Courses terminées</h2>
              <ul className="mt-2 divide-y divide-[var(--oc-border)]">
                {review.races.map(race => (
                  <li key={`${race.day}-${race.name}`} className="flex items-baseline justify-between gap-3 py-2 text-[14px]">
                    <span className="font-semibold text-[var(--oc-text)]">{race.name}</span>
                    <span className="text-right text-[13px] text-[var(--oc-muted)]">
                      {formatDay(race.day)}
                      {race.distance_km ? ` · ${formatNumber(race.distance_km)} km` : ''}
                      {race.time_minutes ? ` · ${formatHours(race.time_minutes)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  )
}

function evolution(current: number, previous: number): string {
  const change = Math.round(((current - previous) / previous) * 100)
  return `${change > 0 ? '+' : ''}${change} %`
}
