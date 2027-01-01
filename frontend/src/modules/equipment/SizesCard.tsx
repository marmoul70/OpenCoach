/**
 * « Tes tailles » : pointure, haut, bas, gants… notées une fois, et la taille de chaque objet
 * rangée par marque, pour commander ou remplir une inscription sans chercher.
 */

import { Pencil, Ruler } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PanelForm } from '../profile/PanelForm'
import { FIELD, LABEL } from '../budget/styles'
import type { InventoryRow } from './inventory'
import { EMPTY_SIZES, SIZE_LABELS, filledSizes, sizesByBrand, type Sizes } from './sizes'
import { fetchSizes, saveSizes } from './sizesApi'
import { useRemembered } from '../../core/cache/remembered'

export function SizesCard({ rows }: { rows: InventoryRow[] }) {
  const [sizes, setSizes] = useRemembered<Sizes | null>('sizes', null)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let active = true
    fetchSizes().then(value => { if (active) setSizes(value) }).catch(() => { if (active) setSizes(EMPTY_SIZES) })
    return () => { active = false }
  }, [setSizes])

  if (sizes === null) return null
  const filled = filledSizes(sizes)
  const brands = sizesByBrand(rows)
  const empty = filled.length === 0 && brands.length === 0 && !sizes.notes

  return (
    <section aria-label="Tes tailles" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
          <Ruler className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" /> Tes tailles
        </h2>
        {!empty && (
          <button type="button" onClick={() => setEditing(true)} aria-label="Modifier tes tailles" className="flex size-9 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-text)]">
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {empty ? (
        <>
          <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-muted)]">Pointure, haut, bas, gants… notés une fois, sous la main pour commander ou t’inscrire.</p>
          <button type="button" onClick={() => setEditing(true)} className="mt-3 inline-flex h-11 items-center rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-semibold text-white">Noter mes tailles</button>
        </>
      ) : (
        <>
          {filled.length > 0 && (
            <dl className="mt-3 grid grid-cols-2 gap-2 min-[480px]:grid-cols-4">
              {filled.map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2">
                  <dt className="truncate text-[13px] text-[var(--oc-muted)]">{label}</dt>
                  <dd className="truncate text-[17px] font-bold text-[var(--oc-text)]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {brands.length > 0 && (
            <div className="mt-3">
              <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">Par marque, d’après ton matériel</h3>
              <ul className="mt-1.5 divide-y divide-[var(--oc-border)]">
                {brands.map(line => (
                  <li key={`${line.brand}-${line.kind}-${line.size}`} className="flex items-baseline justify-between gap-3 py-1.5 text-[14px]">
                    <span className="min-w-0 truncate text-[var(--oc-text-secondary)]"><b className="font-semibold text-[var(--oc-text)]">{line.brand}</b> · {line.kind}</span>
                    <span className="shrink-0 font-bold text-[var(--oc-text)]">{line.size}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sizes.notes && <p className="mt-3 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{sizes.notes}</p>}
        </>
      )}

      {editing && <SizesForm initial={sizes} onClose={() => setEditing(false)} onSaved={setSizes} />}
    </section>
  )
}

function SizesForm({ initial, onClose, onSaved }: { initial: Sizes, onClose: () => void, onSaved: (sizes: Sizes) => void }) {
  const [draft, setDraft] = useState<Sizes>(initial)
  return (
    <PanelForm
      title="Tes tailles"
      eyebrow="Matériel"
      saved="Tailles enregistrées"
      hint="La taille de chaque paire ou de chaque vêtement se note dans sa fiche : elle apparaît ici par marque."
      onClose={onClose}
      onSave={async () => { onSaved(await saveSizes(draft)) }}
    >
      <div className="grid grid-cols-2 gap-3">
        {SIZE_LABELS.map(([key, label, placeholder]) => (
          <label key={key} className={LABEL}>
            {label}
            <input className={`${FIELD} mt-1`} value={draft[key] ?? ''} maxLength={20} placeholder={placeholder} onChange={event => setDraft({ ...draft, [key]: event.target.value })} />
          </label>
        ))}
        <label className={`${LABEL} col-span-2`}>
          Note (facultatif)
          <input className={`${FIELD} mt-1`} value={draft.notes ?? ''} maxLength={300} placeholder="Ex. telle marque taille petit : une demi-pointure de plus" onChange={event => setDraft({ ...draft, notes: event.target.value })} />
        </label>
      </div>
    </PanelForm>
  )
}
