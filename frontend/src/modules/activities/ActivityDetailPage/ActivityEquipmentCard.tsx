import { useState } from 'react'
import { Footprints, Watch } from 'lucide-react'

import {
  updateActivityShoe,
  type ActivityEquipment,
  type ActivityShoe,
} from '../../../core/activities'

import { CARD, CARD_TITLE } from './styles'
import { ErrorText } from '../../../components/ui/ErrorText'

function shoeLabel(shoe: ActivityShoe): string {
  return [shoe.brand, shoe.model].filter(Boolean).join(' ')
}

/** Matériel de la sortie : paire utilisée (modifiable) et montre. */
export function ActivityEquipmentCard({ activityId, equipment, onChange, bare = false }: {
  activityId: string
  equipment: ActivityEquipment | null | undefined
  onChange?: (equipment: ActivityEquipment) => void
  /** Sans cadre ni titre, dans un panneau. */
  bare?: boolean
}) {
  const [current, setCurrent] = useState<ActivityEquipment | null>(equipment ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!current || (!current.watch && current.shoe_options.length === 0 && !current.shoe)) return null

  const change = async (value: string) => {
    setSaving(true)
    setError(null)
    try {
      const next = await updateActivityShoe(activityId, value || null)
      setCurrent(next)
      onChange?.(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Modification impossible.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={bare ? '' : CARD} aria-label="Matériel utilisé">
      {!bare && <h2 className={CARD_TITLE}>Matériel utilisé</h2>}
      <div className={`${bare ? '' : 'mt-3 '}space-y-3 text-sm`}>
        {(current.shoe || current.shoe_options.length > 0) && (
          <div className="flex items-start gap-3">
            <Footprints className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-[var(--oc-muted-soft)]">Chaussures</p>
              {current.shoe_editable ? (
                <select
                  aria-label="Chaussures de la sortie"
                  value={current.shoe?.id ?? ''}
                  disabled={saving}
                  onChange={event => { void change(event.target.value) }}
                  className="mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-transparent px-2 py-1.5 font-semibold text-[var(--oc-text)]"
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
                <p className="mt-1 text-[13px] tabular-nums text-[var(--oc-muted)]">{current.shoe.distance_km.toLocaleString('fr-FR')} km au compteur</p>
              )}
              {!current.shoe_editable && (
                <p className="mt-1 text-[13px] text-[var(--oc-muted-soft)]">Sortie antérieure au kilométrage saisi : déjà comptée.</p>
              )}
              {error && <ErrorText className="mt-1">{error}</ErrorText>}
            </div>
          </div>
        )}
        {current.watch && (
          <div className="flex items-start gap-3">
            <Watch className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            <div>
              <p className="text-[13px] text-[var(--oc-muted-soft)]">Montre</p>
              <p className="mt-0.5 font-semibold text-[var(--oc-text)]">{current.watch}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
