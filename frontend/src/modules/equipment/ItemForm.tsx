/**
 * Formulaire d'un élément du matériel, dans un panneau latéral : type au
 * choix à la création, puis les champs propres au type (kilométrage et
 * seuils pour les chaussures et vélos, catégorie et note pour le reste).
 */

import { Paperclip, ScanBarcode, X } from 'lucide-react'
import { useState } from 'react'

import type { EntryFields } from '../../core/budget/budgetStore'
import type { GearCategory } from '../../core/equipment/gearApi'
import { lookupEquipmentBarcode } from '../../core/equipment/purchaseApi'
import { BarcodeScanner } from '../nutrition/stock/BarcodeScanner'
import { LoadFields } from './LoadFields'
import { loadField } from './strengthLoad'
import { emptyPurchase, purchaseToFields } from '../budget/purchase'
import { PurchaseFields } from '../budget/PurchaseFields'
import { FIELD, LABEL, PRIMARY, QUIET } from '../budget/styles'
import { TYPE_LABELS, type ItemType } from './inventory'
import { PROOF_ACCEPT } from './proofs/proofText'
import { applyScan, scanMessage } from './scan'
import type { ItemDraft } from './useInventory'

/** Facture choisie pendant l'ajout, envoyée une fois l'objet créé. */
export interface ProofDraft {
  file: File
  purchasedOn: string
}

const SHOE_CATEGORIES = [['road', 'Route'], ['trail', 'Trail'], ['mixed', 'Mixte']] as const
const BIKE_CATEGORIES = [['road', 'Route'], ['gravel', 'Gravel'], ['mtb', 'VTT'], ['indoor', 'Home trainer']] as const
const TYPES: ItemType[] = ['shoe', 'bike', 'watch', 'gear']

function numberOrUndefined(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

function text(value: number | undefined): string {
  return value === undefined ? '' : String(value).replace('.', ',')
}

export function ItemForm({
  initial,
  creating,
  categories,
  onSubmit,
  onCancel,
}: {
  initial: ItemDraft
  creating: boolean
  categories: GearCategory[]
  onSubmit: (draft: ItemDraft, purchase: EntryFields | null, proof: ProofDraft | null) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [numbers, setNumbers] = useState({ distance: text(initial.distanceKm), warning: text(initial.warningKm), limit: text(initial.limitKm) })
  const [purchase, setPurchase] = useState(() => emptyPurchase())
  const [busy, setBusy] = useState(false)
  const [scan, setScan] = useState<'closed' | 'open' | 'searching'>('closed')
  const [scanNote, setScanNote] = useState('')
  const [invoice, setInvoice] = useState<File | null>(null)
  const fields = creating ? purchaseToFields(purchase) : null
  const valid = draft.name.trim().length > 0 && fields !== undefined

  function pickType(type: ItemType) {
    const category = type === 'gear' ? categories[0]?.key ?? '' : type === 'watch' ? '' : 'road'
    setDraft({ ...draft, type, category })
  }

  async function search(code: string) {
    setScan('searching')
    try {
      const found = await lookupEquipmentBarcode(code)
      setDraft(current => applyScan(current, found, categories))
      setScanNote(scanMessage(found))
    } catch (error) {
      setScanNote(error instanceof Error ? error.message : 'La recherche du code n’a pas abouti.')
    } finally {
      setScan('closed')
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    try {
      await onSubmit({
        ...draft,
        distanceKm: numberOrUndefined(numbers.distance),
        warningKm: numberOrUndefined(numbers.warning),
        limitKm: numberOrUndefined(numbers.limit),
      }, fields ?? null, invoice ? { file: invoice, purchasedOn: purchase.purchasedOn } : null)
    } finally {
      setBusy(false)
    }
  }

  const tracked = draft.type === 'shoe' || draft.type === 'bike'
  const categoryOptions = draft.type === 'shoe' ? SHOE_CATEGORIES : draft.type === 'bike' ? BIKE_CATEGORIES : null

  if (scan === 'searching') return <p role="status" className="text-[14px] text-[var(--oc-muted)]">Recherche de l’article…</p>
  if (scan === 'open') {
    return (
      <div className="space-y-4">
        <BarcodeScanner onCode={code => { void search(code) }} />
        <button type="button" onClick={() => setScan('closed')} className={`${QUIET} w-full`}>Remplir à la main</button>
      </div>
    )
  }

  return (
    <form onSubmit={event => { void submit(event) }} className="space-y-4">
      {creating && (
        <div>
          <button
            type="button"
            onClick={() => setScan('open')}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] active:scale-[0.96]"
          >
            <ScanBarcode className="h-5 w-5" aria-hidden="true" /> Scanner le code-barres
          </button>
          {scanNote && <p role="status" className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">{scanNote}</p>}
        </div>
      )}

      {creating && (
        <fieldset>
          <legend className={LABEL}>Type</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {TYPES.map(type => (
              <button
                key={type}
                type="button"
                aria-pressed={draft.type === type}
                onClick={() => pickType(type)}
                className={`h-11 rounded-[10px] border text-[14px] font-semibold transition ${draft.type === type ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'border-[var(--oc-border)] text-[var(--oc-text-secondary)] hover:border-[var(--oc-border-strong)]'}`}
              >
                {TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Marque (facultatif)
          <input className={`${FIELD} mt-1`} value={draft.brand} maxLength={80} onChange={event => setDraft({ ...draft, brand: event.target.value })} />
        </label>
        <label className={LABEL}>
          {draft.type === 'gear' ? 'Nom' : 'Modèle'}
          <input className={`${FIELD} mt-1`} value={draft.name} maxLength={120} required onChange={event => setDraft({ ...draft, name: event.target.value })} />
        </label>

        {categoryOptions && (
          <label className={LABEL}>
            Catégorie
            <select className={`${FIELD} mt-1`} value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>
              {categoryOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        )}
        {draft.type === 'gear' && (
          <>
            <label className={LABEL}>
              Catégorie
              <select className={`${FIELD} mt-1`} value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>
                {categories.map(category => <option key={category.key} value={category.key}>{category.label}</option>)}
              </select>
            </label>
            <label className={`${LABEL} sm:col-span-2`}>
              Note (facultatif)
              <input className={`${FIELD} mt-1`} value={draft.notes} maxLength={300} placeholder="Ex. 125 cm, pliables" onChange={event => setDraft({ ...draft, notes: event.target.value })} />
            </label>
          </>
        )}

        {draft.type === 'gear' && (
          <LoadFields
            category={draft.category} kg={draft.loadKg ?? ''} band={draft.bandLevel ?? ''}
            onKg={loadKg => setDraft({ ...draft, loadKg })} onBand={bandLevel => setDraft({ ...draft, bandLevel })}
            labelClass={LABEL} fieldClass={FIELD}
          />
        )}

        {(draft.type === 'shoe' || (draft.type === 'gear' && loadField(draft.category) === null)) && (
          <label className={LABEL}>
            {draft.type === 'shoe' ? 'Pointure (facultatif)' : 'Taille (facultatif)'}
            <input className={`${FIELD} mt-1`} value={draft.size} maxLength={draft.type === 'shoe' ? 12 : 20} placeholder={draft.type === 'shoe' ? 'Ex. 44 ⅔' : 'Ex. M, 38, 10 L'} onChange={event => setDraft({ ...draft, size: event.target.value })} />
          </label>
        )}

        {tracked && (
          <label className={LABEL}>
            Kilomètres actuels
            <input className={`${FIELD} mt-1`} inputMode="decimal" value={numbers.distance} onChange={event => setNumbers({ ...numbers, distance: event.target.value })} />
          </label>
        )}
        {draft.type === 'shoe' && (
          <>
            <label className={LABEL}>
              Alerte à partir de (km, facultatif)
              <input className={`${FIELD} mt-1`} inputMode="decimal" value={numbers.warning} placeholder="Ex. 650" onChange={event => setNumbers({ ...numbers, warning: event.target.value })} />
            </label>
            <label className={LABEL}>
              Durée de vie (km, facultatif)
              <input className={`${FIELD} mt-1`} inputMode="decimal" value={numbers.limit} placeholder="800 si vide" onChange={event => setNumbers({ ...numbers, limit: event.target.value })} />
            </label>
          </>
        )}
        {draft.type === 'bike' && (
          <label className={LABEL}>
            Entretien tous les (km, facultatif)
            <input className={`${FIELD} mt-1`} inputMode="decimal" value={numbers.limit} onChange={event => setNumbers({ ...numbers, limit: event.target.value })} />
          </label>
        )}

        {creating && <PurchaseFields draft={purchase} onChange={setPurchase} optional />}
      </div>

      {creating && (
        <div>
          <p className={LABEL}>Facture ou preuve d’achat (facultatif)</p>
          {invoice ? (
            <div className="mt-1 flex h-12 items-center gap-2.5 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-3">
              <Paperclip className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[var(--oc-text)]">{invoice.name}</span>
              <button type="button" aria-label="Retirer la facture" onClick={() => setInvoice(null)} className="flex h-11 w-11 shrink-0 items-center justify-center text-[var(--oc-muted)]">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <label className="mt-1 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-[var(--oc-border-strong)] text-[14px] font-semibold text-[var(--oc-accent)] focus-within:ring-2 focus-within:ring-[var(--oc-accent)]">
              <Paperclip className="h-4 w-4" aria-hidden="true" /> Photo ou PDF
              <input
                type="file" accept={PROOF_ACCEPT} className="sr-only" aria-label="Ajouter une facture"
                onChange={event => { setInvoice(event.target.files?.[0] ?? null); event.target.value = '' }}
              />
            </label>
          )}
        </div>
      )}

      {tracked && (
        <p className="text-[13px] text-[var(--oc-muted)]">Les kilomètres augmentent seuls à chaque sortie associée à ce matériel.</p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className={QUIET}>Annuler</button>
        <button type="submit" disabled={busy || !valid} className={PRIMARY}>{creating ? 'Ajouter' : 'Enregistrer'}</button>
      </div>
    </form>
  )
}
