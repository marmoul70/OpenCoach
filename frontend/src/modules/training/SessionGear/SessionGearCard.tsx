/**
 * « Ton matériel » sur la page d'une séance sans course (renfo, musculation, souplesse…),
 * à la place de la paire : l'athlète touche un ou plusieurs objets de son Matériel
 * de renfo (pastilles), ou en ajoute un sans quitter la séance. La montre de la sortie
 * associée y est rappelée : pas de seconde carte « Matériel utilisé », ni de chaussures.
 */

import { Check, Dumbbell, Plus, Watch } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { ErrorText } from '../../../components/ui/ErrorText'
import { chipClass } from '../../../components/ui/chip'
import { fetchGear, fetchGearCategories, type GearCategory, type GearItem } from '../../../core/equipment/gearApi'
import { STRENGTH_GEAR } from '../../equipment/inventory'
import { loadText } from '../../equipment/strengthLoad'
import { AddGearPanel } from '../../strength/StrengthGear'
import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { fetchSessionGear, orderGear, saveSessionGear } from './sessionGearApi'

/** « Haltères · 12,5 kg », « Élastique · moyen ». */
function chipLabel(item: GearItem): string {
  const load = loadText(item.category, item.load_kg, item.band_level)
  return load ? `${item.name} · ${load}` : item.name
}

export function SessionGearCard({ sessionId, watch }: { sessionId: string, watch?: string | null }) {
  const [items, setItems] = useState<GearItem[] | null>(null)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [categories, setCategories] = useState<GearCategory[]>([])
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadItems = useCallback(() => fetchGear()
    .then(all => { const active = orderGear(all.filter(item => item.active && STRENGTH_GEAR.has(item.category))); setItems(active); return active })
    .catch(() => { setItems([]); return [] as GearItem[] }), [])

  useEffect(() => {
    let alive = true
    void loadItems()
    fetchSessionGear(sessionId).then(ids => { if (alive) setChosen(ids) }).catch(() => { if (alive) setChosen([]) })
    fetchGearCategories().then(all => { if (alive) setCategories(all.filter(item => STRENGTH_GEAR.has(item.key))) }).catch(() => undefined)
    return () => { alive = false }
  }, [sessionId, loadItems])

  if (items === null || chosen === null) return null
  const selected = chosen.map(id => items.find(item => item.id === id)).filter((item): item is GearItem => Boolean(item))

  const openPanel = () => { setDraft(selected.map(item => item.id)); setError(null); setOpen(true) }
  const toggle = (id: string) => setDraft(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])

  const save = () => {
    setSaving(true)
    setError(null)
    saveSessionGear(sessionId, draft)
      .then(ids => { setChosen(ids); setOpen(false) })
      .catch(() => setError('Impossible d’enregistrer ton matériel. Réessaie.'))
      .finally(() => setSaving(false))
  }

  // Un objet ajouté depuis la séance est choisi d'office.
  const added = () => {
    const before = new Set(items.map(item => item.id))
    setAdding(false)
    void loadItems().then(all => {
      const fresh = all.filter(item => !before.has(item.id)).map(item => item.id)
      if (fresh.length) setDraft(current => [...current, ...fresh])
    })
  }

  return (
    <section className={CARD} aria-label="Ton matériel">
      <div className="flex items-center justify-between gap-3">
        <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
          <Dumbbell className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" />
          Ton matériel
        </h2>
        <button type="button" onClick={openPanel} aria-haspopup="dialog" className="oc-tap rounded-full px-3 py-1.5 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]">
          {selected.length ? 'Changer' : 'Choisir'}
        </button>
      </div>
      {selected.length ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {selected.map(item => (
            <li key={item.id} className="max-w-full truncate rounded-full bg-[var(--oc-surface-muted)] px-3 py-1 text-[14px] font-semibold text-[var(--oc-text)]">{chipLabel(item)}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-[14px] text-[var(--oc-text-secondary)]">Au poids du corps.</p>
      )}
      {watch && (
        <p className="mt-2.5 flex items-center gap-2 text-[14px] text-[var(--oc-text-secondary)]">
          <Watch className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          <span className="min-w-0 truncate">Montre : <span className="font-semibold text-[var(--oc-text)]">{watch}</span></span>
        </p>
      )}

      {open && (
        <PagePanel eyebrow="Ta séance" title="Ton matériel" onClose={() => setOpen(false)}>
          <p className="text-[14px] text-[var(--oc-text-secondary)]">Touche tout ce que tu prends.</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {items.map(item => {
              const on = draft.includes(item.id)
              return (
                <button key={item.id} type="button" role="checkbox" aria-checked={on} disabled={saving} onClick={() => toggle(item.id)} className={chipClass(on, 'max-w-full')}>
                  {on && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span className="truncate">{chipLabel(item)}</span>
                </button>
              )
            })}
            <button type="button" onClick={() => setAdding(true)} className={chipClass(false, 'border-dashed text-[var(--oc-accent)]')}>
              <Plus className="h-4 w-4" aria-hidden="true" />Ajouter
            </button>
          </div>
          <button type="button" disabled={saving} onClick={save} className="mt-5 w-full rounded-full bg-[var(--oc-accent-solid)] px-4 py-3 text-[15px] font-semibold text-white transition enabled:active:scale-[0.96] disabled:opacity-60">
            {saving ? 'Enregistrement…' : draft.length ? 'Enregistrer' : 'Sans matériel'}
          </button>
          {error && <ErrorText className="mt-3">{error}</ErrorText>}
        </PagePanel>
      )}
      {adding && <AddGearPanel categories={categories} onClose={() => setAdding(false)} onAdded={added} />}
    </section>
  )
}
