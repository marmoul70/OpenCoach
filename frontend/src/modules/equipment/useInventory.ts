/**
 * Données et actions de la page Matériel : profil (chaussures, vélos,
 * montres) et autre matériel, réunis dans un seul inventaire.
 */

import { useEffect, useMemo } from 'react'

import { createBudgetEntry, type EntryFields } from '../../core/budget/budgetStore'
import {
  createGear,
  deleteGear,
  fetchGear,
  fetchGearCategories,
  updateGear,
  type GearCategory,
  type GearItem,
} from '../../core/equipment/gearApi'
import { updateAthleteProfile, useAthleteProfile } from '../../core/profile'
import type { AthleteEquipment } from '../../core/profile/types'
import { createEquipmentId } from './equipmentId'
import { buildInventory, type InventoryRow, type ItemType } from './inventory'
import { loadPayload } from './strengthLoad'
import { useRemembered } from '../../core/cache/remembered'

/** Saisie du formulaire, commune aux quatre types. */
export interface ItemDraft {
  type: ItemType
  brand: string
  name: string
  category: string
  notes: string
  /** Pointure ou taille (chaussures et autre matériel). */
  size: string
  /** Renfo : poids en kg (texte saisi) ou résistance d'un élastique. */
  loadKg?: string
  bandLevel?: string
  distanceKm?: number
  warningKm?: number
  limitKm?: number
  /** Code-barres scanné à l'ajout : retenu pour un prochain achat du même article. */
  barcode?: string
}

type ProfileList = 'shoes' | 'bikes' | 'watches'
const LIST: Record<Exclude<ItemType, 'gear'>, ProfileList> = { shoe: 'shoes', bike: 'bikes', watch: 'watches' }

async function editEquipment(change: (equipment: AthleteEquipment) => AthleteEquipment) {
  await updateAthleteProfile(current => ({ ...current, equipment: change(current.equipment) }))
}

function profileFields(draft: ItemDraft) {
  const brand = draft.brand.trim() || undefined
  const model = draft.name.trim()
  if (draft.type === 'shoe') {
    return {
      brand, model,
      category: (draft.category || 'road') as 'road' | 'trail' | 'mixed',
      distanceKm: draft.distanceKm ?? 0,
      warningDistanceKm: draft.warningKm,
      maxDistanceKm: draft.limitKm,
      size: draft.size.trim() || undefined,
    }
  }
  if (draft.type === 'bike') {
    return {
      brand, model,
      category: (draft.category || 'road') as 'road' | 'gravel' | 'mtb' | 'indoor',
      distanceKm: draft.distanceKm ?? 0,
      maintenanceDistanceKm: draft.limitKm,
    }
  }
  return { brand, model }
}

export function useInventory() {
  const profile = useAthleteProfile()
  const [gear, setGear] = useRemembered<GearItem[] | null>('gear', null)
  const [categories, setCategories] = useRemembered<GearCategory[]>('gear-categories', [])

  useEffect(() => {
    let active = true
    Promise.all([fetchGearCategories(), fetchGear()])
      .then(([nextCategories, items]) => {
        if (!active) return
        setCategories(nextCategories)
        setGear(items)
      })
      .catch(() => { if (active) setGear([]) })
    return () => { active = false }
  }, [setGear, setCategories])

  const rows = useMemo(() => buildInventory(profile.equipment, gear ?? []), [profile.equipment, gear])

  /** Crée ou modifie un élément ; renvoie son identifiant. */
  async function save(draft: ItemDraft, row: InventoryRow | null, purchase: EntryFields | null): Promise<string> {
    let id = row?.id ?? ''
    if (draft.type === 'gear') {
      const load = loadPayload(draft.category, draft.loadKg ?? '', draft.bandLevel ?? '')
      if (load === 'invalid') throw new Error('Le poids n’est pas lisible (exemple : 8 ou 12,5).')
      const input = { category: draft.category, name: draft.name.trim(), brand: draft.brand.trim() || null, notes: draft.notes.trim() || null, size: draft.size.trim() || null, ...load, active: row?.active ?? true }
      const saved = row ? await updateGear(row.id, input) : await createGear(input)
      id = saved.id
      setGear(current => row ? (current ?? []).map(item => (item.id === saved.id ? saved : item)) : [...(current ?? []), saved])
    } else {
      const list = LIST[draft.type]
      const fields = profileFields(draft)
      if (row) {
        await editEquipment(equipment => ({
          ...equipment,
          [list]: (equipment[list] as { id: string }[]).map(item => (item.id === row.id ? { ...item, ...fields } : item)),
        }))
      } else {
        id = createEquipmentId()
        const created = { id, active: true, ...(draft.type === 'watch' ? {} : { preferred: false }), ...fields }
        await editEquipment(equipment => ({ ...equipment, [list]: [...equipment[list], created] }))
      }
    }
    if (!row && purchase) await createBudgetEntry({ ...purchase, kind: draft.type, ref_id: id })
    return id
  }

  async function setStored(row: InventoryRow, stored: boolean) {
    if (row.type === 'gear') {
      const item = gear?.find(other => other.id === row.id)
      if (!item) return
      const saved = await updateGear(row.id, { category: item.category, name: item.name, brand: item.brand, notes: item.notes, size: item.size ?? null, active: !stored })
      setGear(current => (current ?? []).map(other => (other.id === saved.id ? saved : other)))
      return
    }
    const list = LIST[row.type]
    await editEquipment(equipment => ({
      ...equipment,
      [list]: (equipment[list] as { id: string, active: boolean }[]).map(item => (item.id === row.id ? { ...item, active: !stored } : item)),
    }))
  }

  /** Une seule paire (ou un seul vélo) préférée par catégorie, comme avant. */
  async function togglePreferred(row: InventoryRow) {
    if (row.type !== 'shoe' && row.type !== 'bike') return
    const list = LIST[row.type]
    await editEquipment(equipment => {
      const items = equipment[list] as { id: string, category?: string, preferred: boolean }[]
      const selected = items.find(item => item.id === row.id)
      if (!selected) return equipment
      const next = !selected.preferred
      return {
        ...equipment,
        [list]: items.map(item => {
          if (item.id === row.id) return { ...item, preferred: next }
          return next && (item.category ?? '') === (selected.category ?? '') ? { ...item, preferred: false } : item
        }),
      }
    })
  }

  async function remove(row: InventoryRow) {
    if (row.type === 'gear') {
      await deleteGear(row.id)
      setGear(current => (current ?? []).filter(item => item.id !== row.id))
      return
    }
    const list = LIST[row.type]
    await editEquipment(equipment => ({
      ...equipment,
      [list]: (equipment[list] as { id: string }[]).filter(item => item.id !== row.id),
    }))
  }

  return { rows, loading: gear === null, categories, equipment: profile.equipment, gear: gear ?? [], save, setStored, togglePreferred, remove }
}
