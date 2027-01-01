/**
 * « Ton stock » : une carte par produit avec ce qu'il reste face au besoin de la
 * prochaine course, rachat en deux touches, lecture du code-barres. Un produit
 * racheté garde sa fiche et tous ses achats.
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
import { needNote } from '../fuelPlan'
import { KIND_ICONS } from '../kindIcons'
import { findDuplicate, formatNumber, formatWeight, fullName, KINDS, productInput, unitPlural } from './product'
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

function details(item: NutritionProduct): string {
  return [
    item.kind_label,
    `${item.carbohydrates_g.toLocaleString('fr-FR')} g de glucides`,
    item.sodium_mg ? `${item.sodium_mg.toLocaleString('fr-FR')} mg de sodium` : null,
    item.caffeine_mg ? `${item.caffeine_mg.toLocaleString('fr-FR')} mg de caféine` : null,
    item.kind === 'drink' && item.serving_volume_ml ? `1 dose pour ${item.serving_volume_ml} ml` : null,
  ].filter(Boolean).join(' · ')
}

export function ProductsSection({ needs = new Map() }: { needs?: Map<string, number> }) {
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
    <section aria-label="Ton stock">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)] lg:text-[20px]">Ton stock</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">Ce que tu notes après une séance est retiré tout seul.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" aria-label="Scanner" onClick={() => setPanel({ mode: 'scan' })} className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[14px] font-semibold text-[var(--oc-text)] hover:border-[var(--oc-accent)] sm:w-auto sm:px-3.5">
            <ScanBarcode className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">Scanner</span>
          </button>
          <button type="button" aria-label="Ajouter" onClick={() => setPanel({ mode: 'add' })} className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] sm:w-auto sm:px-3.5">
            <Plus className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ajouter</span>
          </button>
        </div>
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
        <p className="mt-3 rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">
          Aucun produit. Scanne ton gel, ta compote ou ta poudre, ou recopie l’étiquette.
        </p>
      )}

      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map(item => {
          const Icon = KIND_ICONS[item.kind] ?? KIND_ICONS.other
          const expired = budget?.expiring.some(entry => entry.ref_id === item.id && entry.status === 'expired') ?? false
          const need = item.active ? needs.get(item.id) : undefined
          const note = expired ? null : needNote(item.stock, need)
          const stock = item.stock
          const ratio = need && stock != null ? Math.min(1, stock / need) : null
          return (
            <li key={item.id} className="flex min-w-0 flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3.5">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] ${item.active && !expired ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-bold leading-snug text-[var(--oc-text)]">{fullName(item)}{item.active ? '' : ' (rangé)'}</p>
                  <p className="text-[13px] text-[var(--oc-muted)]">{details(item)}</p>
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
              {stock == null ? (
                <button type="button" onClick={() => setPanel({ mode: 'stock', product: item })} className="mt-3 min-h-9 text-left text-[14px] font-semibold text-[var(--oc-accent)]">
                  Stock non compté : compter
                </button>
              ) : (
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className={`text-[30px] font-extrabold leading-none tracking-[-0.04em] tabular-nums ${expired || stock <= 0 ? 'text-[var(--oc-muted)]' : 'text-[var(--oc-text)]'}`}>{formatNumber(stock)}</span>
                  <span className="text-[14px] text-[var(--oc-muted)]">
                    {stock >= 2 ? unitPlural(item.kind) : unitPlural(item.kind).slice(0, -1)}
                    {item.kind === 'drink' && item.serving_weight_g && stock > 0 ? ` · ${formatWeight(stock * item.serving_weight_g)}` : ''}
                  </span>
                </p>
              )}
              {ratio !== null && !expired && (
                <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]">
                  <span className={`block h-full rounded-full ${note?.short ? 'bg-[var(--oc-zone-4)]' : 'bg-[var(--oc-accent)]'}`} style={{ width: `${ratio * 100}%` }} />
                </span>
              )}
              {expired && <p className="mt-1.5 text-[13px] font-semibold text-[var(--oc-zone-4)]">Périmé : ne compte pas pour la course</p>}
              {note && <p className={`mt-1.5 text-[13px] ${note.short ? 'font-semibold text-[var(--oc-zone-4)]' : 'text-[var(--oc-muted)]'}`}>{note.text}</p>}
              {!note && !expired && stock != null && stock <= 0 && <p className="mt-1.5 text-[13px] font-semibold text-[var(--oc-zone-4)]">Plus en stock</p>}
              <div aria-hidden="true" className="min-h-3 flex-1" />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--oc-border)] pt-2.5">
                <ExpiryNote refId={item.id} />
                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                  <button type="button" aria-label={`J’ai racheté ${item.name}`} onClick={() => setPanel({ mode: 'restock', product: item })} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--oc-accent-soft)] px-3 text-[14px] font-semibold text-[var(--oc-accent)]">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Racheté
                  </button>
                  <PriceTag kind="nutrition" refId={item.id} name={item.name} />
                </div>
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
