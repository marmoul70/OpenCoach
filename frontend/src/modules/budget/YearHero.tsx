/** Carte nuit : dépensé dans l'année, comparaison avec l'année d'avant, courbe cumulée mois par mois. */


import { NightWatermark } from '../../components/ui/NightWatermark'
import { areaPath, smoothPath, type Point } from '../../components/charts/paths'
import { formatEuros, type Budget } from '../../core/budget/budgetStore'
import { comparison, cumulative, type PurchaseRow } from './budgetMath'

const W = 600
const H = 170
const MONTH_LETTERS = 'JFMAMJJASOND'.split('')

function wholeEuros(value: number): string {
  return `${Math.round(value).toLocaleString('fr-FR')} €`
}

function Curve({ current, previous, lastMonth, year }: { current: number[], previous: number[], lastMonth: number, year: number }) {
  const top = Math.max(1, ...current.slice(0, lastMonth + 1), ...previous) * 1.08
  const point = (values: number[], count: number): Point[] => values.slice(0, count).map((value, index) => [index / 11 * W, H - value / top * H])
  const now = point(current, lastMonth + 1)
  const before = point(previous, 12)
  const end = now.at(-1)
  return (
    <div className="mt-4">
      <svg viewBox={`0 -8 ${W} ${H + 12}`} className="block h-auto w-full overflow-visible" role="img" aria-label={`Dépenses cumulées ${year} : ${wholeEuros(current[lastMonth])} ; ${year - 1} : ${wholeEuros(previous[11])}`}>
        <defs>
          <linearGradient id="budget-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b83ff" stopOpacity="0.45" />
            <stop offset="1" stopColor="#5b83ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {previous[11] > 0 && <path d={smoothPath(before)} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
        {now.length > 1 && <path d={areaPath(now, H)} fill="url(#budget-area)" />}
        <path d={smoothPath(now)} fill="none" stroke="#a9bcff" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {end && <circle cx={end[0]} cy={end[1]} r="5" fill="#ffffff" stroke="#141a2b" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-[13px] text-[var(--oc-night-text-4)]">
        {MONTH_LETTERS.map((letter, index) => <span key={index} className={index <= lastMonth ? '' : 'opacity-60'}>{letter}</span>)}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-night-text-3)]">
        <span className="flex items-center gap-1.5"><i className="h-[3px] w-3.5 rounded-full bg-[var(--oc-night-accent)]" />{year}, cumulé</span>
        {previous[11] > 0 && <span className="flex items-center gap-1.5"><i className="w-3.5 border-t-2 border-dashed border-white/50" />{year - 1}</span>}
      </div>
    </div>
  )
}

export function YearHero({ budget, rows, year, years, today, onYear }: {
  budget: Budget, rows: PurchaseRow[], year: number, years: number[], today: string, onYear: (year: number) => void
}) {
  const thisYear = Number(today.slice(0, 4))
  const entry = budget.years.find(item => item.year === year)
  const total = entry?.total_eur ?? 0
  const compare = comparison(budget, rows, year, today)
  const lastMonth = year === thisYear ? Number(today.slice(5, 7)) - 1 : 11
  const current = cumulative(rows, year)
  const previous = cumulative(rows, year - 1)

  return (
    <section
      aria-label="Dépenses par année"
      className="oc-night-glow oc-watermarked h-full rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6"
    >
      <NightWatermark motif="steps" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-[var(--oc-night-text-3)]">{year > thisYear ? `Déjà prévu pour ${year}` : `Dépensé en ${year}`}</p>
        {years.length > 1 && (
          <div role="group" aria-label="Choisir l’année" className="flex gap-1">
            {years.map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={item === year}
                onClick={() => onYear(item)}
                className={`h-8 rounded-full px-3 text-[13px] font-bold transition ${item === year ? 'bg-white text-[var(--oc-nav-bg)]' : 'bg-white/10 text-[var(--oc-night-text-3)] hover:bg-white/[0.16]'}`}
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-1.5 text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em] tabular-nums lg:text-[46px]">{formatEuros(total)}</p>
      <p className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[14px] text-[var(--oc-night-text-3)]">
        {year <= thisYear && entry && <span>{wholeEuros(entry.monthly_eur)} par mois</span>}
        {compare && compare.percent !== null && (
          <span>
            <b className={compare.percent > 0 ? 'text-[var(--oc-night-warm)]' : 'text-[var(--oc-night-accent)]'}>{compare.percent > 0 ? '+' : ''}{compare.percent} %</b>
            {' '}face à {year - 1}{compare.sameDate ? ' à la même date' : ''} ({wholeEuros(compare.previous)})
          </span>
        )}
      </p>
      {(current[11] > 0 || previous[11] > 0) && <Curve current={current} previous={previous} lastMonth={lastMonth} year={year} />}
      <p className="mt-3 text-[13px] text-[var(--oc-night-text-4)]">
        {formatEuros(budget.total_eur)} depuis le début{budget.undated_eur > 0 ? `, dont ${formatEuros(budget.undated_eur)} sans date d’achat` : ''}.
      </p>
    </section>
  )
}
