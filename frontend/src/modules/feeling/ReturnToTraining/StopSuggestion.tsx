/**
 * Depuis le check-in : maladie ou forte douleur qui risque de durer.
 * Propose de mettre le plan en pause (arrêt sur plusieurs jours), puis
 * la carte de reprise prend le relais. Seul point d'entrée de l'arrêt.
 */

import { useEffect, useState } from 'react'

import { Pause } from 'lucide-react'

import type { PainLocation } from '../../../core/checkin'

import { BODY_SIDES, PAIN_AREAS } from '../FeelingWidgets/utils'

import {
  addDays,
  declareStop,
  fetchReturnPlan,
  isoDate,
  RETURN_UPDATED_EVENT,
} from './returnToTrainingApi'


function painNotes(locations: PainLocation[]): string | null {
  const labels = locations.map(location => {
    const area = PAIN_AREAS.find(item => item.value === location.area)?.label ?? 'Autre'
    const side = location.side === 'left' || location.side === 'right'
      ? ` ${BODY_SIDES.find(item => item.value === location.side)?.label.toLowerCase()}`
      : ''
    return `${area}${side}`
  })
  return labels.length ? labels.join(', ') : null
}


export function StopSuggestion({
  illness,
  painRating,
  painLocations,
}: {
  illness: boolean
  painRating: number
  painLocations: PainLocation[]
}) {
  const relevant = illness || painRating <= 2
  const today = isoDate(new Date())
  const [hasStop, setHasStop] = useState<boolean | null>(null)
  const [end, setEnd] = useState(addDays(today, 3))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!relevant) return
    let cancelled = false
    const load = () => {
      fetchReturnPlan()
        .then(plan => {
          // Un arrêt ou une reprise déjà suivis : rien à proposer.
          if (!cancelled) setHasStop(plan !== null && plan.status !== 'completed')
        })
        .catch(() => {
          if (!cancelled) setHasStop(true)
        })
    }
    load()
    window.addEventListener(RETURN_UPDATED_EVENT, load)
    return () => {
      cancelled = true
      window.removeEventListener(RETURN_UPDATED_EVENT, load)
    }
  }, [relevant])

  if (!relevant || hasStop !== false) return null

  const kind = illness ? 'illness' : 'injury'

  return (
    <form
      aria-label="Mettre le plan en pause"
      className="space-y-3 rounded-[13px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 md:col-span-2"
      onSubmit={event => {
        event.preventDefault()
        setBusy(true)
        setError(null)
        declareStop({
          kind,
          start_date: today,
          expected_end_date: end,
          notes: kind === 'injury' ? painNotes(painLocations) : null,
        })
          .catch(reason => setError(reason instanceof Error ? reason.message : 'Action impossible pour le moment.'))
          .finally(() => setBusy(false))
      }}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <Pause className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[var(--oc-text)]">
            {illness ? 'Malade pour plusieurs jours ?' : 'Douleur qui risque de durer ?'}
          </p>
          <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
            Mets le plan en pause : plus de séance jusqu’à la date prévue
            {illness ? '' : ' (vélo ou natation possibles sans douleur)'}, puis le coach te guide palier par palier pour
            reprendre. Pour une seule journée, le check-in suffit : la séance du jour est déjà adaptée.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-[13px] font-medium text-[var(--oc-muted)]">
          Fin prévue (tu pourras ajuster)
          <input
            type="date"
            className="mt-1 block rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[14px] text-[var(--oc-text)]"
            value={end}
            min={today}
            onChange={event => setEnd(event.target.value)}
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent)] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          Mettre le plan en pause
        </button>
      </div>
      {error && <p role="alert" className="text-[13px] text-[var(--oc-danger)]">{error}</p>}
    </form>
  )
}
