/**
 * Scanner puis ranger : produit connu, on ajoute l'achat ; code inconnu, on
 * l'associe à un produit de la liste ou on crée la fiche.
 */

import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'

import { lookupBarcode, updateProduct, type BarcodeResult, type NutritionProduct } from '../../../core/nutrition/productsApi'
import { PRIMARY } from '../../budget/styles'
import { BarcodeScanner } from './BarcodeScanner'
import { fullName, productInput } from './product'
import { RestockForm } from './RestockForm'

export function ScanFlow({ products, onCreate, onDone, onError, onCancel }: {
  products: NutritionProduct[]
  onCreate: (initial: Partial<NutritionProduct>) => void
  onDone: (product: NutritionProduct, message: string) => void
  onError: (message: string) => void
  onCancel: () => void
}) {
  const [result, setResult] = useState<BarcodeResult | null>(null)
  const [known, setKnown] = useState<NutritionProduct | null>(null)
  const [searching, setSearching] = useState(false)

  async function search(code: string) {
    setSearching(true)
    try {
      const found = await lookupBarcode(code)
      setResult(found)
      setKnown(found.product)
    } catch (error) {
      onError(error instanceof Error ? error.message : '')
    } finally {
      setSearching(false)
    }
  }

  async function link(product: NutritionProduct, barcode: string) {
    try {
      setKnown(await updateProduct(product.id, { ...productInput(product), barcode }))
    } catch (error) {
      onError(error instanceof Error ? error.message : '')
    }
  }

  if (searching) return <p role="status" className="text-[14px] text-[var(--oc-muted)]">Recherche du produit…</p>
  if (known) {
    return (
      <div className="space-y-3">
        <p className="text-[19px] font-bold text-[var(--oc-text)]">{fullName(known)}</p>
        <RestockForm product={known} onDone={message => onDone(known, message)} onError={onError} onCancel={onCancel} />
      </div>
    )
  }
  if (!result) return <BarcodeScanner onCode={code => { void search(code) }} />

  const { barcode, suggestion } = result
  const free = products.filter(product => !product.barcode)
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[17px] font-bold text-[var(--oc-text)]">{suggestion ? fullName(suggestion) : 'Nouveau code-barres'}</p>
        <p className="text-[13px] text-[var(--oc-muted)]">Code {barcode} · pas encore dans tes produits</p>
      </div>
      {free.length > 0 && (
        <section aria-label="Produits sans code-barres">
          <h3 className="text-[14px] font-semibold text-[var(--oc-text)]">C’est un produit que tu as déjà ?</h3>
          <p className="text-[13px] text-[var(--oc-muted)]">Touche-le : la prochaine fois, il sera reconnu tout seul.</p>
          <ul className="mt-2 space-y-1.5">
            {free.map(product => (
              <li key={product.id}>
                <button type="button" onClick={() => { void link(product, barcode) }} className="flex min-h-12 w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-4 py-2 text-left hover:bg-[var(--oc-surface-hover)]">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{fullName(product)}</span>
                    <span className="block text-[13px] text-[var(--oc-muted)]">{product.kind_label}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button
        type="button"
        className={`${PRIMARY} w-full`}
        onClick={() => onCreate({
          barcode,
          name: suggestion?.name,
          brand: suggestion?.brand,
          carbohydrates_g: suggestion?.carbohydrates_g ?? undefined,
          sodium_mg: suggestion?.sodium_mg,
          serving_weight_g: suggestion?.serving_weight_g,
          pack_weight_g: suggestion?.pack_weight_g,
        })}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Créer un nouveau produit
      </button>
      {suggestion && <p className="text-[13px] text-[var(--oc-muted)]">Fiche préremplie d’après Open Food Facts : vérifie-la avec l’étiquette.</p>}
    </div>
  )
}
