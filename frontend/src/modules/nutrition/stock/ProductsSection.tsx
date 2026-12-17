/**
 * « Mes produits de course » : stock restant, rachat en deux touches, lecture
 * du code-barres. Un produit racheté garde sa fiche et tous ses achats.
 */

import { Archive, ArchiveRestore, ListChecks, Pencil, Plus, ScanBarcode, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { ActionMenu } from '../../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { createBudgetEntry, refreshBudget, useBudget, type EntryFields } from '../../../core/budget/budgetStore'
import {
  correctStock,
  createProduct,
  deleteProduct,
  fetchProducts,
  mergeProducts,
  updateProduct,
  type NutritionProduct,
  type ProductInput,
} from '../../../core/nutrition/productsApi'
import { ExpiryNote, PriceTag } from '../../budget/PriceTag'
import { findDuplicate, fullName, KINDS, productInput, stockLabel } from './product'
import { ProductForm } from './ProductForm'
import { RestockForm } from './RestockForm'
import { ScanFlow } from './ScanFlow'
import { StockForm } from './StockForm'

type Panel =
  | { mode: 'scan' }
  | { mode: 'add', initial?: Partial<NutritionProduct> }
  | { mode: 'edit' | 'restock' | 'stock', product: NutritionProduct }

const TITLES: Record<Panel['mode'], string> = {
  scan: 'Scanner un produit',
  add: 'Ajouter un produit',
  edit: 'Modifier le produit',
  restock: 'J’en ai racheté',
  stock: 'Corriger le stock',
}

const STOCK_TONES = {
  ok: 'text-[var(--oc-text)]',
  low: 'text-[var(--oc-zone-4)]',
  unknown: 'font-normal text-[var(--oc-muted)]',
}

function details(item: NutritionProduct): string {
  return [
    item.kind_label,
    `${item.carbohydrates_g.toLocaleString('fr-FR')} g de glucides`,
    item.sodium_mg ? `${item.sodium_mg.toLocaleString('fr-FR')} mg de sodium` : null,
    item.caffeine_mg ? `${item.caffeine_mg.toLocaleString('fr-FR')} mg de caféine` : null,
    item.kind === 'drink' && item.serving_volume_ml ? `1 dose pour ${item.serving_volume_ml} ml` : null,
  ].filter(Boolean).join(' · ')
}

export function ProductsSection() {
  const { toast } = useToast()
  const { budget } = useBudget()
  const [items, setItems] = useState<NutritionProduct[] | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [toDelete, setToDelete] = useState<NutritionProduct | null>(null)

  const reload = useCallback(async () => {
    try {
      setItems(await fetchProducts())
    } catch {
      setItems(current => current ?? [])
    }
  }, [])

  // Un achat modifié depuis le budget change aussi le stock.
  useEffect(() => { void reload() }, [reload, budget])

  const close = () => setPanel(null)
  const fail = (title: string) => (message: string) => toast({ type: 'error', title, message })

  async function run(action: () => Promise<unknown>, failure: string): Promise<boolean> {
    try {
      await action()
      await reload()
      return true
    } catch (error) {
      fail(failure)(error instanceof Error ? error.message : '')
      return false
    }
  }

  async function add(input: ProductInput, purchase: EntryFields | null) {
    let created: NutritionProduct | null = null
    const done = await run(async () => { created = await createProduct(input) }, 'Ajout impossible')
    if (!done || !created) return
    const { id, name } = created as NutritionProduct
    close()
    toast({ type: 'success', title: 'Produit ajouté', message: name })
    if (purchase) {
      await run(() => createBudgetEntry({ ...purchase, kind: 'nutrition', ref_id: id }), 'Achat non enregistré')
    }
  }

  function restocked(product: NutritionProduct, message: string) {
    close()
    void reload()
    toast({ type: 'success', title: fullName(product), message: `${message} en stock` })
  }

  const order = new Map(KINDS.map((kind, index) => [kind.key, index]))
  const sorted = [...(items ?? [])].sort((a, b) =>
    Number(b.active) - Number(a.active)
    || (order.get(a.kind) ?? 9) - (order.get(b.kind) ?? 9)
    || a.name.localeCompare(b.name))
  const double = findDuplicate(items ?? [])

  return (
    <section aria-label="Mes produits de course" className="rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Mes produits de course</h2>
      <p className="text-[13px] text-[var(--oc-muted)]">Ce qu’il te reste, boîte après boîte. Ce que tu notes après une séance est retiré tout seul.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setPanel({ mode: 'scan' })} className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[var(--oc-accent)] px-3 text-[14px] font-semibold text-white">
          <ScanBarcode className="h-[18px] w-[18px]" aria-hidden="true" />
          Scanner
        </button>
        <button type="button" onClick={() => setPanel({ mode: 'add' })} className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] px-3 text-[14px] font-semibold text-[var(--oc-text)] hover:border-[var(--oc-accent)]">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter
        </button>
      </div>

      {double && (
        <div className="mt-3 rounded-[14px] bg-[var(--oc-accent-soft)] p-4">
          <p className="text-[14px] text-[var(--oc-text)]"><strong>{fullName(double.keep)}</strong> est deux fois dans ta liste.</p>
          <button
            type="button"
            onClick={() => {
              void run(async () => {
                await mergeProducts(double.keep.id, double.duplicate.id)
                await refreshBudget()
              }, 'Réunion impossible').then(done => {
                if (done) toast({ type: 'success', title: 'Fiches réunies', message: 'Tous les achats sont gardés.' })
              })
            }}
            className="mt-1 min-h-11 text-left text-[14px] font-semibold text-[var(--oc-accent)]"
          >
            Réunir les deux fiches, en gardant tous les achats
          </button>
        </div>
      )}

      {items !== null && items.length === 0 && (
        <p className="mt-4 rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
          Aucun produit. Scanne ton gel, ta compote ou ta poudre, ou recopie l’étiquette.
        </p>
      )}

      <ul className="mt-3 divide-y divide-[var(--oc-border)]">
        {sorted.map(item => {
          const stock = stockLabel(item)
          return (
            <li key={item.id} className="py-3">
              <div className="flex items-start gap-2">
                <div className={`min-w-0 flex-1 ${item.active ? '' : 'opacity-60'}`}>
                  <p className="break-words text-[15px] font-semibold text-[var(--oc-text)]">{fullName(item)}{item.active ? '' : ' (rangé)'}</p>
                  <p className="text-[13px] text-[var(--oc-muted)]">{details(item)}</p>
                  <p className={`mt-1 text-[15px] font-bold tabular-nums ${STOCK_TONES[stock.tone]}`}>{stock.text}</p>
                  <ExpiryNote refId={item.id} />
                </div>
                <ActionMenu
                  compact
                  ariaLabel={`Options de ${item.name}`}
                  groups={[
                    {
                      items: [
                        { key: 'stock', label: item.stock == null ? 'Compter le stock' : 'Corriger le stock', description: 'Dis combien il t’en reste.', icon: <ListChecks className="h-4 w-4" />, onSelect: () => setPanel({ mode: 'stock', product: item }) },
                        { key: 'edit', label: 'Modifier la fiche', description: 'Étiquette, boîte et code-barres.', icon: <Pencil className="h-4 w-4" />, onSelect: () => setPanel({ mode: 'edit', product: item }) },
                        item.active
                          ? { key: 'store', label: 'Ranger', description: 'Plus proposé pour les courses.', icon: <Archive className="h-4 w-4" />, onSelect: () => { void run(() => updateProduct(item.id, { ...productInput(item), active: false }), 'Modification impossible') } }
                          : { key: 'restore', label: 'Réutiliser', icon: <ArchiveRestore className="h-4 w-4" />, onSelect: () => { void run(() => updateProduct(item.id, { ...productInput(item), active: true }), 'Modification impossible') } },
                      ],
                    },
                    { items: [{ key: 'delete', label: 'Supprimer', icon: <Trash2 className="h-4 w-4" />, onSelect: () => setToDelete(item) }] },
                  ]}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" aria-label={`J’ai racheté ${item.name}`} onClick={() => setPanel({ mode: 'restock', product: item })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--oc-accent-soft)] px-3 text-[14px] font-semibold text-[var(--oc-accent)]">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  J’en ai racheté
                </button>
                <PriceTag kind="nutrition" refId={item.id} name={item.name} />
              </div>
            </li>
          )
        })}
      </ul>

      {panel && (
        <PagePanel eyebrow={'product' in panel ? fullName(panel.product) : 'Nutrition'} title={TITLES[panel.mode]} onClose={close}>
          {panel.mode === 'scan' && (
            <ScanFlow
              products={sorted}
              onCreate={initial => setPanel({ mode: 'add', initial })}
              onDone={restocked}
              onError={fail('Produit non ajouté')}
              onCancel={close}
            />
          )}
          {panel.mode === 'add' && <ProductForm initial={panel.initial} submitLabel="Ajouter" withPurchase onSubmit={add} onCancel={close} />}
          {panel.mode === 'edit' && (
            <ProductForm
              initial={panel.product}
              submitLabel="Enregistrer"
              onSubmit={async input => { if (await run(() => updateProduct(panel.product.id, input), 'Modification impossible')) close() }}
              onCancel={close}
            />
          )}
          {panel.mode === 'restock' && (
            <RestockForm product={panel.product} onDone={message => restocked(panel.product, message)} onError={fail('Achat non enregistré')} onCancel={close} />
          )}
          {panel.mode === 'stock' && (
            <StockForm
              product={panel.product}
              onSubmit={async servings => {
                const done = await run(async () => {
                  await correctStock(panel.product.id, servings)
                  await refreshBudget()
                }, 'Correction impossible')
                if (done) close()
              }}
              onCancel={close}
            />
          )}
        </PagePanel>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce produit ?"
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          const item = toDelete
          setToDelete(null)
          if (item) void run(() => deleteProduct(item.id), 'Suppression impossible')
        }}
        onCancel={() => setToDelete(null)}
      >
        {toDelete ? `${fullName(toDelete)} et son stock. Ses achats restent dans le budget. Boîte finie ? Garde la fiche pour la prochaine.` : ''}
      </ConfirmDialog>
    </section>
  )
}
