/** « Ta saison » : la ligne qui monte d'aujourd'hui à l'objectif, une pastille par course. */

import { areaPath, smoothPath, type Point } from '../../../components/charts/paths'
import { seasonHeight, type Season } from '../season'
import { formatDateShort } from './utils'


const LINE: Point[] = Array.from({ length: 13 }, (_, index) => [index / 12 * 100, 100 - seasonHeight(index / 12) * 100] as const)

export function SeasonCard({ season }: { season: Season }) {
  const goal = season.points.at(-1)!
  return (
    <section aria-label="Ta saison" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ta saison</h2>
        <p className="text-[13px] text-[var(--oc-muted)]">{season.points.length} courses · {season.weeks} semaine{season.weeks > 1 ? 's' : ''}</p>
      </div>
      <div aria-hidden="true" className="relative mx-2.5 mt-2 h-[84px]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <path d={areaPath(LINE, 100)} fill="var(--oc-accent-soft)" />
          <path d={smoothPath(LINE)} fill="none" stroke="var(--oc-accent)" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="absolute h-3 w-3 -translate-x-1/2 translate-y-1/2 rounded-full bg-[var(--oc-accent)]" style={{ left: 0, bottom: `${seasonHeight(0) * 100}%` }} />
        {season.points.map(({ race, x, y, goal: isGoal }) => (
          <span
            key={race.id}
            title={`${race.name} · ${formatDateShort(race.date)}`}
            className={`absolute -translate-x-1/2 translate-y-1/2 rounded-full ${isGoal ? 'h-[18px] w-[18px] border-[3px] border-[var(--oc-surface)] bg-[var(--oc-accent)] ring-2 ring-[var(--oc-accent)]' : 'h-3 w-3 border-[2.5px] border-[var(--oc-accent)] bg-[var(--oc-surface)]'}`}
            style={{ left: `${x * 100}%`, bottom: `${y * 100}%` }}
          />
        ))}
      </div>
      <p className="mt-2 flex justify-between gap-3 text-[13px] text-[var(--oc-muted)]">
        <span>Aujourd’hui</span>
        <span className={goal.goal ? 'font-semibold text-[var(--oc-accent)]' : ''}>
          {goal.goal ? 'Objectif' : 'Dernière'} · {new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${goal.race.date}T12:00:00`))}
        </span>
      </p>
    </section>
  )
}
