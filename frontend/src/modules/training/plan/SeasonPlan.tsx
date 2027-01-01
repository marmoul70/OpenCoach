/**
 * « Ta saison » : toute la préparation jusqu'à l'objectif principal, en barres
 * semaine par semaine (passé = temps couru, à venir = temps prévu), puis les blocs
 * et les courses. Une barre touchée affiche sa semaine.
 */

import { ArrowRight, Flag } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { fetchTrainingTrends } from '../../health/LongTermTrends/trendsApi'
import type { CoachTrajectory } from '../trajectoryApi'

import { PHASE_COLORS, shortDate } from './raceRoadWeeks'
import { seasonPlan, type SeasonWeek } from './seasonPlan'
import { formatMinutes } from './weekLoad'

const DONE_COLOR = 'color-mix(in srgb, var(--oc-text) 30%, transparent)'

function hours(minutes: number): string {
  return minutes >= 60 ? `${Math.round(minutes / 60).toLocaleString('fr-FR')} h` : `${Math.round(minutes)} min`
}

function weekLine(week: SeasonWeek): string {
  const parts = [week.state === 'past' ? `Couru : ${formatMinutes(week.minutes ?? 0)}` : week.minutes ? `${week.label} · ${formatMinutes(week.minutes)} prévues` : week.label]
  if (week.longRunMinutes) parts.push(`sortie longue ${formatMinutes(week.longRunMinutes)}`)
  if (week.elevationGainM) parts.push(`D+ ${Math.round(week.elevationGainM)} m`)
  for (const race of week.races) parts.push(`course : ${race.name}`)
  return parts.join(' · ')
}

function openPath(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function SeasonPlan({ trajectory, onSelectWeek }: {
  trajectory: CoachTrajectory | null
  onSelectWeek: (weekStart: string) => void
}) {
  const [done, setDone] = useState<Record<string, number>>({})
  const weeksBack = useMemo(() => {
    if (!trajectory) return 0
    const start = new Date(`${trajectory.preparationStartDate}T12:00:00`).getTime()
    return Math.min(52, Math.max(8, Math.ceil((Date.now() - start) / (7 * 86_400_000)) + 1))
  }, [trajectory])

  useEffect(() => {
    if (weeksBack === 0) return
    let alive = true
    fetchTrainingTrends(weeksBack)
      .then(trends => { if (alive) setDone(Object.fromEntries(trends.weeks.map(week => [week.week_start, week.total_minutes]))) })
      .catch(() => undefined)
    return () => { alive = false }
  }, [weeksBack])

  const plan = useMemo(() => seasonPlan(trajectory, done), [trajectory, done])
  const [selected, setSelected] = useState<string | null>(null)
  if (!plan) {
    return (
      <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-4 py-3.5 text-[14px] text-[var(--oc-text-secondary)]">
        Ajoute une course en « Objectif principal » : le coach construit ta saison jusqu’à elle.
      </p>
    )
  }
  const highest = Math.max(1, ...plan.weeks.map(week => week.minutes ?? 0))
  const shown = plan.weeks.find(week => week.weekStart === selected) ?? plan.weeks.find(week => week.state === 'current') ?? null
  const step = Math.ceil(plan.weeks.length / 8)

  return (
    <div className="space-y-4">
      <section aria-label="Ta saison" className="oc-night-glow oc-watermarked rounded-[14px] bg-[var(--oc-nav-bg)] ring-1 ring-white/5 px-[18px] py-4 text-[var(--oc-nav-text)]">
        <NightWatermark motif="week" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] text-[var(--oc-nav-muted)]">Ta saison · semaine {plan.weekNumber} sur {plan.totalWeeks}</p>
            <h2 className="mt-0.5 text-[17px] font-extrabold leading-tight tracking-[-0.03em]">{plan.race.name}</h2>
            <p className="mt-0.5 text-[14px] text-[var(--oc-nav-muted)]">{shortDate(plan.race.date)}</p>
          </div>
          <p className="shrink-0 text-[32px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{plan.daysLeft === 0 ? 'Jour J' : `J-${plan.daysLeft}`}</p>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ['Déjà couru', hours(plan.doneMinutes)],
            ['Encore prévu', hours(plan.plannedMinutes)],
            ['Plus longue sortie', plan.longestRunMinutes ? formatMinutes(plan.longestRunMinutes) : '—'],
          ].map(([term, value]) => (
            <div key={term} className="rounded-[12px] bg-white/[0.06] px-2 py-2">
              <dt className="text-[13px] text-[var(--oc-nav-muted)]">{term}</dt>
              <dd className="mt-0.5 text-[17px] font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Semaine par semaine" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-[18px] py-3.5">
        <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Semaine par semaine</h3>
        <div className="mt-2 flex items-end gap-[3px]" data-no-gesture>
          {plan.weeks.map((week, index) => {
            const active = shown?.weekStart === week.weekStart
            const color = week.phase ? PHASE_COLORS[week.phase] : DONE_COLOR
            return (
              <button
                key={week.weekStart}
                type="button"
                onClick={() => setSelected(week.weekStart)}
                aria-pressed={active}
                aria-label={`Semaine du ${shortDate(week.weekStart)} : ${weekLine(week)}`}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[8px] pb-1 pt-1.5 ${active ? 'bg-[var(--oc-accent-soft)]' : ''}`}
              >
                <span className="flex h-4 items-center text-[var(--oc-accent)]">{week.races.length > 0 && <Flag className="h-3.5 w-3.5" aria-hidden="true" />}</span>
                <span className="flex h-24 w-full items-end justify-center">
                  <span
                    className={`w-full max-w-[22px] rounded-[5px] ${week.state === 'current' ? 'ring-2 ring-[var(--oc-accent)] ring-offset-1 ring-offset-[var(--oc-surface)]' : ''}`}
                    style={{ height: `${Math.max(4, ((week.minutes ?? 0) / highest) * 100)}%`, background: color, opacity: week.light ? 0.55 : 1 }}
                  />
                </span>
                <span className="h-[18px] whitespace-nowrap text-[13px] tabular-nums text-[var(--oc-muted)]">
                  {index % step === 0 ? `${week.weekStart.slice(8)}/${week.weekStart.slice(5, 7)}` : ''}
                </span>
              </button>
            )
          })}
        </div>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-muted)]">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: DONE_COLOR }} />Fait</span>
          {plan.blocks.map(block => block.phase).filter((phase, index, all) => all.indexOf(phase) === index).map(phase => (
            <span key={phase} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: PHASE_COLORS[phase] }} />
              {plan.blocks.find(block => block.phase === phase)?.label}
            </span>
          ))}
        </p>
        {shown && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5">
            <p className="min-w-0 text-[14px] leading-snug text-[var(--oc-text)]">
              <strong className="block">Semaine du {shortDate(shown.weekStart)}</strong>
              {weekLine(shown)}
            </p>
            {shown.state !== 'past' && (
              <button type="button" onClick={() => onSelectWeek(shown.weekStart)} className="oc-tap inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--oc-accent)]">
                Voir <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </section>

      {plan.blocks.length > 0 && (
        <section aria-label="Les blocs" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-[18px] py-3.5">
          <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Les blocs</h3>
          <ol className="mt-2 divide-y divide-[var(--oc-border)]">
            {plan.blocks.map(block => (
              <li key={block.from} className="flex gap-3 py-2.5">
                <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: PHASE_COLORS[block.phase] }} />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[var(--oc-text)]">
                    {block.label} <span className="font-normal text-[var(--oc-muted)]">· {shortDate(block.from)} → {shortDate(block.to)} · {block.weeks} sem.{block.minutes ? ` · ${hours(block.minutes)}` : ''}</span>
                  </p>
                  <p className="text-[13px] leading-snug text-[var(--oc-muted)]">{block.races.length ? `Course : ${block.races.join(', ')}. ` : ''}{block.focus}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {plan.races.length > 0 && (
        <section aria-label="Tes courses" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-[18px] py-3.5">
          <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Tes courses</h3>
          <ul className="mt-2 divide-y divide-[var(--oc-border)]">
            {plan.races.map(race => (
              <li key={`${race.date}-${race.name}`} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{race.name}</span>
                  <span className="block text-[13px] text-[var(--oc-muted)]">{shortDate(race.date)}{race.distanceKm ? ` · ${race.distanceKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` : ''}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold ${race.priority === 'primary' ? 'bg-[var(--oc-accent-solid)] text-white' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]'}`}>
                  {race.priority === 'primary' ? 'Objectif' : 'Préparation'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button type="button" onClick={() => openPath('/help?section=method-season')} className="oc-tap px-1 text-[14px] font-semibold text-[var(--oc-accent)]">
        Comment le coach construit ta saison
      </button>
    </div>
  )
}
