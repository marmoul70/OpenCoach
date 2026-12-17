/** Résultat d'une course courue, abandonnée (DNF) ou sans départ (DNS). */

import { ChevronRight, Link2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchRaceActivityCandidates } from '../../../core/races/api'
import { activityPath } from '../../activities/activityRoute'
import { openPath } from '../../widgets/openPath'
import { formatPlanDuration } from '../racePlanApi'
import type { Race, RaceActivityCandidate } from '../types'
import { EditOutcomeButton } from './RaceOutcomePanel'
import { formatNumber } from './utils'


const TITLES: Record<string, string> = {
  completed: 'Terminée',
  abandoned: 'Abandon · DNF',
  not_participated: 'Pas de départ · DNS',
}

export function CompletedRace({ race, onEdit }: { race: Race, onEdit: () => void }) {
  const result = race.actualResult
  const [linked, setLinked] = useState<RaceActivityCandidate | null>(null)

  useEffect(() => {
    if (!race.activityId) return setLinked(null)
    let active = true
    fetchRaceActivityCandidates(race.id)
      .then(items => { if (active) setLinked(items.find(item => item.id === race.activityId) ?? null) })
      .catch(() => { if (active) setLinked(null) })
    return () => { active = false }
  }, [race.id, race.activityId])

  const figures: [string, string][] = race.status === 'not_participated' ? [] : [
    ...(result.distanceKm !== undefined ? [['Distance', `${formatNumber(result.distanceKm)} km`] as [string, string]] : []),
    ...(result.elevationGainM !== undefined ? [['Dénivelé', `${formatNumber(Math.round(result.elevationGainM))} m`] as [string, string]] : []),
    ...(result.durationMinutes !== undefined ? [['Temps', formatPlanDuration(Math.round(result.durationMinutes))] as [string, string]] : []),
    ...(race.ranking !== undefined && race.status === 'completed' ? [['Classement', `${race.ranking}e`] as [string, string]] : []),
    ...(result.trainingLoad !== undefined ? [['Charge', formatNumber(result.trainingLoad)] as [string, string]] : []),
  ]

  return (
    <section aria-label="Résultat" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Résultat</h2>
          <p className="text-[14px] text-[var(--oc-muted)]">{TITLES[race.status]}</p>
        </div>
        <EditOutcomeButton onOpen={onEdit} />
      </div>

      {figures.length > 0 && (
        <dl className="mt-4 grid grid-cols-3 gap-x-4 gap-y-3.5">
          {figures.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
              <dd className="whitespace-nowrap text-[18px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {linked && (
        <button type="button" onClick={() => openPath(activityPath({ provider: linked.provider, providerActivityId: linked.providerActivityId }))} className="mt-4 flex min-h-12 w-full items-center gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3.5 py-2.5 text-left transition hover:bg-[var(--oc-surface-hover)]">
          <Link2 className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">{linked.name}</span>
            <span className="block text-[13px] text-[var(--oc-muted)]">Voir la sortie associée</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
        </button>
      )}
      {race.status === 'completed' && !race.activityId && (
        <p className="mt-3 text-[13px] leading-[1.45] text-[var(--oc-muted)]">Aucune sortie associée : touche « Modifier » pour relier celle de ta montre.</p>
      )}
      {race.notes && (
        <p className="mt-4 whitespace-pre-wrap border-t border-[var(--oc-border)] pt-3 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{race.notes}</p>
      )}
    </section>
  )
}
