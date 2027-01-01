/**
 * « Ta préparation » : la sortie longue visée, semaine après semaine, jusqu'à
 * la course. La carte ouvre la liste complète (phases, D+, étapes clés).
 */

import { ChevronRight, Flag } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { PHASE_COLORS } from '../../training/plan/raceRoadWeeks'
import { fetchCoachTrajectory, type CoachTrajectory } from '../../training/trajectoryApi'
import { formatVolumeMinutes } from '../../training/weeklyVolumeApi'
import { PHASE_NAMES } from '../../widgets/racePhases'
import { nextMilestone, preparationBars, preparationWeeks, type PreparationWeek } from './racePreparation'
import { useRemembered } from '../../../core/cache/remembered'

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const SHORT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

function weekLabel(start: string): string {
  return `Sem. du ${SHORT_DATE.format(new Date(`${start}T12:00:00`))}`
}

function WeekList({ weeks }: { weeks: PreparationWeek[] }) {
  return (
    <ol className="space-y-1.5">
      {weeks.map(({ week, state, milestones }) => (
        <li
          key={week.weekStart}
          aria-current={state === 'current' ? 'step' : undefined}
          className={[
            'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] px-3 py-2 text-[13px]',
            state === 'current' ? 'bg-[var(--oc-accent-soft)] ring-1 ring-[var(--oc-accent)]/30' : 'bg-[var(--oc-surface-muted)]',
            state === 'past' ? 'opacity-55' : '',
          ].join(' ')}
        >
          <span className="w-[112px] shrink-0 font-semibold text-[var(--oc-text)]">
            {state === 'current' ? 'Cette semaine' : weekLabel(week.weekStart)}
          </span>
          <span className="text-[var(--oc-text-secondary)]">
            {PHASE_NAMES[week.phase]}
            {week.weekType === 'recovery' ? ' · allégée' : ''}
          </span>
          {week.longRunTargetMinutes != null && !week.raceWeek && (
            <span className="text-[var(--oc-text-secondary)]">
              Sortie longue {formatVolumeMinutes(week.longRunTargetMinutes)}
              {week.longRunElevationGainM ? ` · ${Math.round(week.longRunElevationGainM)} m D+` : ''}
            </span>
          )}
          {milestones.some(label => label !== 'Début de l’affûtage') && (
            <span className="ml-auto flex flex-wrap gap-1.5">
              {milestones.filter(label => label !== 'Début de l’affûtage').map(label => (
                <span
                  key={label}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${label === 'Semaine de course' ? 'bg-[var(--oc-accent-solid)] text-white' : 'bg-[var(--oc-surface)] text-[var(--oc-accent)] ring-1 ring-[var(--oc-accent)]/25'}`}
                >
                  {label === 'Semaine de course' && <Flag className="h-3.5 w-3.5" aria-hidden="true" />}
                  {label}
                </span>
              ))}
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}

export function RacePreparationSection({ race }: { race: { name: string, date: string } }) {
  const [trajectory, setTrajectory] = useRemembered<CoachTrajectory | null>('coach-trajectory', null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchCoachTrajectory()
      .then(value => { if (active) setTrajectory(value) })
      .catch(() => { if (active) setTrajectory(null) })
    return () => { active = false }
  }, [setTrajectory])

  const weeks = preparationWeeks(trajectory, race)
  if (weeks.length === 0) return null
  const next = nextMilestone(weeks)
  const bars = preparationBars(weeks)
  const rank = weeks.findIndex(item => item.state === 'current') + 1
  const phases = [...new Map(weeks.map(({ week }) => [PHASE_COLORS[week.phase], week.phase])).values()]

  return (
    <section aria-label="Ta préparation">
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="block w-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-border-strong)]">
        <span className="flex items-center justify-between gap-3">
          <span role="heading" aria-level={2} className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Ta préparation</span>
          <span className="flex items-center gap-1.5 text-[13px] text-[var(--oc-muted)]">
            {rank > 0 ? `semaine ${rank} sur ${weeks.length}` : `${weeks.length} semaine${weeks.length > 1 ? 's' : ''}`}
            <ChevronRight className="h-4 w-4 text-[var(--oc-muted-soft)]" aria-hidden="true" />
          </span>
        </span>
        <span className="mt-1 block text-[13px] text-[var(--oc-muted)]">Ta sortie longue, semaine par semaine</span>

        <span aria-hidden="true" className="mt-3 flex items-end gap-1.5">
          {bars.map(bar => (
            <span key={bar.weekStart} className="flex min-w-0 flex-1 flex-col items-center">
              <span className={`h-5 whitespace-nowrap text-[13px] font-bold tabular-nums tracking-[-0.03em] ${bar.current ? 'text-[var(--oc-text)]' : 'text-[var(--oc-accent)]'}`}>{bar.value}</span>
              <span className="flex h-[76px] w-full items-end justify-center">
                {bar.race
                  ? <Flag className="mb-1 h-5 w-5 text-[var(--oc-accent)]" />
                  : (
                      <span
                        className="w-full max-w-[46px] rounded-[7px]"
                        style={{
                          height: `${bar.share * 100}%`,
                          background: PHASE_COLORS[bar.phase],
                          boxShadow: bar.current ? '0 0 0 2px var(--oc-surface), 0 0 0 4px var(--oc-accent)' : undefined,
                        }}
                      />
                    )}
              </span>
              <span className={`mt-2 h-[18px] whitespace-nowrap text-[13px] tabular-nums ${bar.current ? 'font-bold text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>{bar.label}</span>
            </span>
          ))}
        </span>

        <span className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--oc-muted)]">
          {phases.map(phase => (
            <span key={phase} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: PHASE_COLORS[phase] }} />
              {PHASE_NAMES[phase]}
            </span>
          ))}
        </span>
        {next && (
          <span className="mt-3 block border-t border-[var(--oc-border)] pt-3 text-[14px] text-[var(--oc-text-secondary)]">
            Prochaine étape : <strong className="font-semibold text-[var(--oc-text)]">{next.milestones[0].toLowerCase()}</strong>, semaine du {LONG_DATE.format(new Date(`${next.week.weekStart}T12:00:00`))}.
          </span>
        )}
      </button>
      {open && (
        <PagePanel eyebrow={race.name} title="Ta préparation" onClose={() => setOpen(false)}>
          <WeekList weeks={weeks} />
        </PagePanel>
      )}
    </section>
  )
}
