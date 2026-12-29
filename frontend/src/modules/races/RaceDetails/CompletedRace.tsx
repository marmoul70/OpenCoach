/** Résultat d'une course courue, abandonnée (DNF) ou sans départ (DNS) : prévu et réalisé. */

import { formatPlanDuration } from '../racePlanApi'
import type { Race } from '../types'
import { EditOutcomeButton } from './RaceOutcomePanel'
import { formatNumber } from './utils'


const TITLES: Record<string, string> = {
  completed: 'Terminée',
  abandoned: 'Abandon · DNF',
  not_participated: 'Pas de départ · DNS',
}

interface Row { label: string, planned: string, actual: string }

function resultRows(race: Race): Row[] {
  if (race.status === 'not_participated') return []
  const { distanceKm, elevationGainM, durationMinutes, trainingLoad } = race.actualResult
  const rows: Row[] = []
  if (durationMinutes !== undefined) rows.push({ label: 'Temps', planned: race.targetTimeMinutes ? formatPlanDuration(race.targetTimeMinutes) : '—', actual: formatPlanDuration(Math.round(durationMinutes)) })
  if (distanceKm !== undefined) rows.push({ label: 'Distance', planned: `${formatNumber(race.distanceKm)} km`, actual: `${formatNumber(distanceKm)} km` })
  if (elevationGainM !== undefined) rows.push({ label: 'Dénivelé', planned: race.elevationGainM ? `${formatNumber(race.elevationGainM)} m` : '—', actual: `${formatNumber(Math.round(elevationGainM))} m` })
  if (trainingLoad !== undefined) rows.push({ label: 'Charge', planned: '—', actual: formatNumber(Math.round(trainingLoad)) })
  if (race.ranking !== undefined && race.status === 'completed') rows.push({ label: 'Classement', planned: '—', actual: race.ranking === 1 ? '1er' : `${race.ranking}e` })
  return rows
}

export function CompletedRace({ race, onEdit }: { race: Race, onEdit: () => void }) {
  const rows = resultRows(race)
  return (
    <section aria-label="Résultat" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Résultat</h2>
          <p className="text-[14px] text-[var(--oc-muted)]">{TITLES[race.status]}</p>
        </div>
        <EditOutcomeButton onOpen={onEdit} />
      </div>

      {rows.length > 0 && (
        <table className="mt-3 w-full text-[14px] tabular-nums">
          <thead>
            <tr className="text-left text-[13px] text-[var(--oc-muted)]">
              <th className="pb-1.5 font-medium"><span className="sr-only">Mesure</span></th>
              <th className="pb-1.5 text-right font-medium">Prévu</th>
              <th className="pb-1.5 pl-3 text-right font-medium">Réalisé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--oc-border)] border-t border-[var(--oc-border)]">
            {rows.map(row => (
              <tr key={row.label}>
                <th scope="row" className="py-2 text-left font-normal text-[var(--oc-text-secondary)]">{row.label}</th>
                <td className="whitespace-nowrap py-2 text-right text-[var(--oc-muted)]">{row.planned}</td>
                <td className="whitespace-nowrap py-2 pl-3 text-right font-bold text-[var(--oc-text)]">{row.actual}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {race.status !== 'not_participated' && !race.activityId && (
        <p className="mt-3 text-[13px] leading-[1.45] text-[var(--oc-muted)]">Aucune sortie associée : touche « Modifier » pour relier celle de ta montre. Tu retrouveras ici la carte et les courbes.</p>
      )}
      {race.notes && (
        <p className="mt-4 whitespace-pre-wrap border-t border-[var(--oc-border)] pt-3 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{race.notes}</p>
      )}
    </section>
  )
}
