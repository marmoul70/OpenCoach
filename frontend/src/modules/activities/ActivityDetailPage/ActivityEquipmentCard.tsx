import { useState } from 'react'
import { Footprints, Watch } from 'lucide-react'

import {
  updateActivityShoe,
  type ActivityEquipment,
  type ActivityShoe,
} from '../../../core/activities'

import { CARD, CARD_TITLE } from './styles'

function shoeLabel(shoe: ActivityShoe): string {
  return [shoe.brand, shoe.model].filter(Boolean).join(' ')
}

/** Matériel de la sortie : paire utilisée (modifiable) et montre. */
export function ActivityEquipmentCard({ activityId, equipment }: { activityId: string; equipment: ActivityEquipment | null | undefined }) {
  const [current, setCurrent] = useState<ActivityEquipment | null>(equipment ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!current || (!current.watch && current.shoe_options.length === 0 && !current.shoe)) return null

  const change = async (value: string) => {
    setSaving(true)
    setError(null)
    try {
      setCurrent(await updateActivityShoe(activityId, value || null))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Modification impossible.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={CARD} aria-label="Matériel utilisé">
      <h2 className={CARD_TITLE}>Matériel utilisé</h2>
      <div className="mt-3 space-y-3 text-sm">
        {(current.shoe || current.shoe_options.length > 0) && (
          <div className="flex items-start gap-3">
            <Footprints className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-[var(--oc-muted-soft)]">Chaussures</p>
              {current.shoe_editable ? (
                <select
                  aria-label="Chaussures de la sortie"
                  value={current.shoe?.id ?? ''}
                  disabled={saving}
                  onChange={event => { void change(event.target.value) }}
                  className="mt-1 w-full rounded-lg border border-[var(--oc-border)] bg-transparent px-2 py-1.5 font-semibold text-[var(--oc-text)]"
                >
                  <option value="">Aucune paire</option>
                  {current.shoe_options.map(shoe => (
                    <option key={shoe.id} value={shoe.id}>{shoeLabel(shoe)}</option>
                  ))}
                </select>
              ) : (
                <p className="mt-0.5 font-semibold text-[var(--oc-text)]">{current.shoe ? shoeLabel(current.shoe) : 'Aucune paire'}</p>
              )}
              {current.shoe && (
                <p className="mt-1 text-xs tabular-nums text-[var(--oc-muted)]">{current.shoe.distance_km.toLocaleString('fr-FR')} km au compteur</p>
              )}
              {!current.shoe_editable && (
                <p className="mt-1 text-[10px] text-[var(--oc-muted-soft)]">Sortie antérieure au kilométrage saisi : déjà comptée.</p>
              )}
              {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
            </div>
          </div>
        )}
        {current.watch && (
          <div className="flex items-start gap-3">
            <Watch className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <p className="text-[11px] text-[var(--oc-muted-soft)]">Montre</p>
              <p className="mt-0.5 font-semibold text-[var(--oc-text)]">{current.watch}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
