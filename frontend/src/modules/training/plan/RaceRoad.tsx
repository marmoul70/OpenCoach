/** Le chemin jusqu'à la prochaine course : barres (PC) ou liste des semaines (téléphone). */

import { ChevronRight } from 'lucide-react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { PHASE_NAMES } from '../../widgets/racePhases'

import { PHASE_COLORS, phaseGroups, raceLine, shortDate, weekText, type RaceRoad } from './raceRoadWeeks'

function slashDate(date: string): string {
  return `${date.slice(8)}/${date.slice(5, 7)}`
}

function countdown(days: number): string {
  return days === 0 ? 'Jour J' : `J-${days}`
}

function NextRaces({ road }: { road: RaceRoad }) {
  if (road.next.length === 0) return null
  return (
    <p className="text-[13px] leading-snug text-[var(--oc-muted)]">
      Ensuite : {road.next.map(race => `${race.name} (${shortDate(race.date)})`).join(' · ')}
    </p>
  )
}

export function RaceRoadCard({ road, selected, onSelectWeek }: {
  road: RaceRoad
  selected: string
  onSelectWeek: (weekStart: string) => void
}) {
  // Une date sur deux (ou trois) quand la course est loin : elles se toucheraient.
  const step = Math.ceil(road.weeks.length / 9)
  const phases = [...new Map(road.weeks.map(week => [PHASE_COLORS[week.phase], week.phase])).values()]
  const shown = road.weeks.find(week => week.weekStart === selected)

  return (
    <section aria-label="Jusqu’à la course" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-[18px] py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 truncate text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]" title={road.race.name}>{road.race.name}</h2>
        <span className="shrink-0 text-[20px] font-extrabold tracking-[-0.03em] text-[var(--oc-accent)]">{countdown(road.daysLeft)}</span>
      </div>
      <div className="mt-1 flex items-end gap-1">
        {road.weeks.map((week, index) => {
          const current = week.weekStart === selected
          return (
            <button
              key={week.weekStart}
              type="button"
              onClick={() => onSelectWeek(week.weekStart)}
              aria-current={current ? 'true' : undefined}
              aria-label={`Semaine du ${shortDate(week.weekStart)} : ${weekText(week)}`}
              title={`${shortDate(week.weekStart)} · ${PHASE_NAMES[week.phase]}\n${weekText(week)}`}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-[12px] pb-1.5 pt-2 transition ${current ? 'bg-[var(--oc-accent-soft)]' : 'hover:bg-[var(--oc-surface-muted)]'}`}
            >
              <span className="flex h-16 w-full items-end justify-center px-[10%]">
                <span className="w-full max-w-[30px] rounded-[8px]" style={{ height: `${week.load * 100}%`, background: PHASE_COLORS[week.phase], opacity: week.light ? 0.55 : 1 }} />
              </span>
              <span className={`h-[18px] whitespace-nowrap text-[13px] tabular-nums ${current ? 'font-bold text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
                {index % step === 0 ? slashDate(week.weekStart) : ''}
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-muted)]">
        {phases.map(phase => (
          <span key={phase} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: PHASE_COLORS[phase] }} />
            {PHASE_NAMES[phase]}
          </span>
        ))}
      </p>
      {shown && <p className="mt-2 text-[14px] text-[var(--oc-text-secondary)]">{weekText(shown)}</p>}
      <div className="mt-1"><NextRaces road={road} /></div>
    </section>
  )
}

export function RaceRoadList({ road, selected, onSelectWeek }: {
  road: RaceRoad
  selected: string
  onSelectWeek: (weekStart: string) => void
}) {
  return (
    <div className="space-y-4">
      <section aria-label="Prochaine course" className="oc-night-glow oc-watermarked flex items-center justify-between gap-3 rounded-[14px] bg-[var(--oc-nav-bg)] ring-1 ring-white/5 px-[18px] py-4 text-[var(--oc-nav-text)]">
        <NightWatermark motif="contours" />
        <div className="min-w-0">
          <p className="text-[14px] text-[var(--oc-nav-muted)]">Prochaine course</p>
          <h2 className="mt-0.5 text-[17px] font-extrabold leading-tight tracking-[-0.03em]">{road.race.name}</h2>
          <p className="mt-0.5 text-[14px] tabular-nums text-[var(--oc-nav-muted)]">{raceLine(road.race)}</p>
        </div>
        <p className="shrink-0 text-[32px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{countdown(road.daysLeft)}</p>
      </section>

      {phaseGroups(road.weeks).map(group => (
        <section key={group.weeks[0].weekStart} aria-label={group.label}>
          <h3 className="mx-1 mb-2 flex items-center gap-2 text-[15px] font-bold text-[var(--oc-text)]">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: PHASE_COLORS[group.phase] }} />
            {group.label}
          </h3>
          <ul className="space-y-1">
            {group.weeks.map((week) => {
              const current = week.weekStart === selected
              return (
                <li key={week.weekStart}>
                  <button
                    type="button"
                    onClick={() => onSelectWeek(week.weekStart)}
                    aria-current={current ? 'true' : undefined}
                    className={`flex min-h-[54px] w-full items-center gap-2.5 rounded-[14px] border px-3 py-2 text-left transition ${current ? 'border-[var(--oc-accent)] bg-[color-mix(in_srgb,var(--oc-accent)_8%,var(--oc-surface))]' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:border-[var(--oc-border-strong)]'}`}
                  >
                    <span className={`w-[60px] shrink-0 text-[14px] font-semibold tabular-nums ${current ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]'}`}>{shortDate(week.weekStart)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block h-2.5 rounded-full" style={{ width: `${week.load * 100}%`, background: PHASE_COLORS[group.phase], opacity: week.light ? 0.55 : 1 }} />
                      <span className="mt-1.5 block text-[13px] leading-snug tabular-nums text-[var(--oc-muted)]">{weekText(week)}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <div className="px-1"><NextRaces road={road} /></div>
    </div>
  )
}
