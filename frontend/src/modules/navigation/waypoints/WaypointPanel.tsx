/** Nom d'un repère du parcours, ou sa suppression. */

import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import type { RouteWaypoint } from '../routeApi'
import { cleanName, WAYPOINT_NAME_MAX, WAYPOINT_SUGGESTIONS } from './waypointRules'


const CHIP = 'min-h-10 rounded-full border border-[var(--oc-border)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] aria-pressed:border-[var(--oc-accent)] aria-pressed:bg-[var(--oc-accent-soft)]'


export function WaypointPanel({ waypoint, onSave, onDelete, onClose }: {
  waypoint: RouteWaypoint
  onSave: (name: string) => void
  onDelete: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(waypoint.name)
  const clean = cleanName(name)

  return (
    <PagePanel eyebrow="Parcours" title="Repère" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">
          Envoyé avec le parcours, ce repère devient un point de passage sur ta montre COROS : elle te prévient à son approche. Garde un nom court, il doit tenir sur l’écran.
        </p>
        <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
          Nom
          <input
            value={name}
            maxLength={WAYPOINT_NAME_MAX}
            onChange={event => setName(event.target.value)}
            className="mt-1 block min-h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] font-medium text-[var(--oc-text)]"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Noms proposés">
          {WAYPOINT_SUGGESTIONS.map(suggestion => (
            <button key={suggestion} type="button" aria-pressed={clean === suggestion} className={CHIP} onClick={() => setName(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!clean}
            onClick={() => onSave(clean)}
            className="min-h-11 flex-1 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[14px] font-bold text-white disabled:opacity-40"
          >
            Garder ce nom
          </button>
          <button type="button" onClick={onDelete} className="min-h-11 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-danger)] enabled:active:scale-[0.96]">
            Supprimer
          </button>
        </div>
      </div>
    </PagePanel>
  )
}
