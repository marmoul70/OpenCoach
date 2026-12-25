/** « Mois par mois » : une barre par mois, son détail dans un panneau. */

import { ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { activityPath } from '../activities/activityRoute'
import { openPath } from '../widgets/openPath'
import { formatDay, formatHours, formatNumber, type SeasonMonth, type SeasonReview } from './seasonApi'
import { monthFromUrl } from './monthReport'
import { MonthReportSection } from './MonthReportSection'
import { evolution, MONTH_INITIALS, recordPath } from './seasonMath'
import { ASIDE, CARD, TITLE } from './styles'

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function MonthPanel({ month, year, unfinished, onClose }: { month: SeasonMonth, year: number, unfinished: boolean, onClose: () => void }) {
  // Un mois en cours ne se compare pas au mois entier de l'an dernier.
  const change = unfinished ? null : evolution(month.distance_km, month.previous_distance_km)
  const outing = month.longest && recordPath(month.longest)
  const facts = [
    ['Distance', `${formatNumber(month.distance_km)} km`],
    ['Dénivelé', `${formatNumber(month.elevation_gain_m)} m`],
    ['Temps', formatHours(month.minutes)],
    ['Sorties', String(month.count)],
    ...(month.previous_distance_km != null ? [[`${capital(month.label)} ${year - 1}`, `${formatNumber(month.previous_distance_km)} km${change ? ` · ${change}` : ''}`]] : []),
  ]
  return (
    <PagePanel eyebrow={String(year)} title={capital(month.label)} onClose={onClose}>
      <dl className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] px-4">
        {facts.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
            <dt className="text-[var(--oc-muted)]">{label}</dt>
            <dd className="text-right font-semibold tabular-nums text-[var(--oc-text)]">{value}</dd>
          </div>
        ))}
      </dl>
      {month.longest && outing && (
        <button type="button" onClick={() => openPath(activityPath(outing))} className="mt-3 flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] px-4 py-3 text-left transition hover:bg-[var(--oc-surface-hover)]">
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-[var(--oc-muted)]">Plus longue sortie · {formatDay(month.longest.day)}</span>
            <span className="block break-words text-[15px] font-semibold text-[var(--oc-text)]">{month.longest.name}</span>
          </span>
          <span className="shrink-0 text-[15px] font-bold tabular-nums text-[var(--oc-text)]">{month.longest.value}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
        </button>
      )}
      <MonthReportSection year={year} month={month.month} />
    </PagePanel>
  )
}

export function YearMonths({ review }: { review: SeasonReview }) {
  const [selected, setSelected] = useState<SeasonMonth | null>(null)
  // Lien de la notification du 1er : « /season?year=2026&month=11 » ouvre ce mois.
  useEffect(() => {
    const wanted = monthFromUrl(window.location.search)
    if (!wanted || (wanted.year != null && wanted.year !== review.year)) return
    const found = review.months.find(item => item.month === wanted.month)
    if (found) setSelected(found)
  }, [review])
  const top = Math.max(...review.months.map(month => month.distance_km), 1)
  const currentMonth = review.in_progress ? new Date().getMonth() + 1 : null
  return (
    <section className={`${CARD} flex min-w-0 flex-col`} aria-label="Mois par mois">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Mois par mois</h2>
        <p className={ASIDE}>km · touche un mois</p>
      </div>
      <div className="mt-3 flex h-[172px] gap-1 lg:h-auto lg:min-h-[250px] lg:flex-1">
        {review.months.map(month => {
          const best = month.distance_km === top && month.distance_km > 0
          return (
            <button
              key={month.month}
              type="button"
              disabled={month.count === 0}
              aria-haspopup="dialog"
              aria-label={`${month.label} : ${formatNumber(month.distance_km)} km`}
              onClick={() => setSelected(month)}
              className="group flex min-w-0 flex-1 flex-col items-center"
            >
              <span className="flex w-full flex-1 flex-col items-center justify-end gap-1">
                {month.count > 0 && <span className={`text-[13px] tabular-nums tracking-[-0.03em] ${best ? 'font-bold text-[var(--oc-accent)]' : 'font-medium text-[var(--oc-muted)]'}`}>{Math.round(month.distance_km)}</span>}
                <span
                  className={`w-full max-w-[34px] rounded-b-[2px] rounded-t-[6px] bg-[var(--oc-accent)] transition-opacity ${best ? '' : 'opacity-35 group-hover:opacity-60'}`}
                  style={{ height: `${month.count > 0 ? Math.max(3, month.distance_km / top * 84) : 0}%` }}
                />
              </span>
              <span aria-hidden="true" className="mt-1.5 text-[13px] text-[var(--oc-muted)]">{MONTH_INITIALS[month.month - 1]}</span>
            </button>
          )
        })}
      </div>
      {selected && <MonthPanel month={selected} year={review.year} unfinished={selected.month === currentMonth} onClose={() => setSelected(null)} />}
    </section>
  )
}
