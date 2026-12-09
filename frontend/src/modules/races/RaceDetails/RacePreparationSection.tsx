/**
 * « Ta préparation » : les semaines du plan consacrées à cette course,
 * avec la sortie longue visée et les étapes clés (répétition générale,
 * week-end choc, affûtage, semaine de course).
 */

import { Flag } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchCoachTrajectory, type CoachTrajectory } from '../../training/trajectoryApi'
import { formatVolumeMinutes } from '../../training/weeklyVolumeApi'
import { nextMilestone, preparationWeeks } from './racePreparation'

const PHASES: Record<string, string> = {
  foundation: 'Fondation',
  base: 'Base',
  build: 'Développement',
  specific: 'Spécifique',
  taper: 'Affûtage',
  recovery: 'Récupération',
}

const SHORT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

function weekLabel(start: string): string {
  return `Sem. du ${SHORT_DATE.format(new Date(`${start}T12:00:00`))}`
}

function daysUntil(date: string): number {
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((new Date(`${date}T00:00:00`).getTime() - start.getTime()) / 86_400_000)
}

export function RacePreparationSection({ race }: { race: { name: string, date: string } }) {
  const [trajectory, setTrajectory] = useState<CoachTrajectory | null>(null)

  useEffect(() => {
    let active = true
    fetchCoachTrajectory()
      .then(value => { if (active) setTrajectory(value) })
      .catch(() => { if (active) setTrajectory(null) })
    return () => { active = false }
  }, [])

  const weeks = preparationWeeks(trajectory, race)
  if (weeks.length === 0) return null
  const next = nextMilestone(weeks)
  const days = daysUntil(race.date)

  return (
    <section aria-label="Ta préparation" className="rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[var(--oc-text)]">Ta préparation</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">
            {weeks.length} semaine{weeks.length > 1 ? 's' : ''} du plan pour cette course
            {next ? ` · prochaine étape : ${next.milestones[0].toLowerCase()}, ${weekLabel(next.week.weekStart).toLowerCase()}` : ''}
          </p>
        </div>
        {days > 0 && (
          <span className="shrink-0 rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-1 text-[13px] font-bold tabular-nums text-[var(--oc-accent)]">
            J-{days}
          </span>
        )}
      </div>

      <ol className="mt-3 space-y-1.5">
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
              {PHASES[week.phase] ?? week.phase}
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
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${label === 'Semaine de course' ? 'bg-[var(--oc-accent)] text-white' : 'bg-[var(--oc-surface)] text-[var(--oc-accent)] ring-1 ring-[var(--oc-accent)]/25'}`}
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
    </section>
  )
}
