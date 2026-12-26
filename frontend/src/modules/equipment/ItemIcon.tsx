/** Icône d'un objet selon sa catégorie : plus lisible que les initiales de la marque. */

import {
  Backpack, Bike, BriefcaseMedical, CupSoda, Dumbbell, Flashlight, Footprints, Glasses, Hand, Layers, Megaphone, Milk,
  MountainSnow, Package, Shirt, ShieldPlus, Snowflake, Ticket, Umbrella, Watch, Wind,
} from 'lucide-react'

import type { InventoryRow } from './inventory'

const GEAR_ICONS: Record<string, typeof Shirt> = {
  tshirt: Shirt, shorts: Shirt, tights: Shirt, underwear: Shirt, socks: Footprints,
  jacket: Wind, waterproof_jacket: Umbrella, waterproof_pants: Umbrella, warm_layer: Layers,
  gloves_hat: Hand, cap_sunglasses: Glasses, gaiters: Footprints,
  poles: MountainSnow, hydration_vest: Backpack, flasks: Milk, headlamp: Flashlight, survival_blanket: ShieldPlus,
  whistle: Megaphone, cup: CupSoda, race_belt: Ticket, microspikes: Snowflake, first_aid: BriefcaseMedical,
  strength_band: Dumbbell, dumbbell: Dumbbell, kettlebell: Dumbbell, pullup_bar: Dumbbell, gym_membership: Dumbbell, home_load: Dumbbell, exercise_mat: Dumbbell,
}

function iconOf(row: Pick<InventoryRow, 'type' | 'categoryKey'>): typeof Shirt {
  if (row.type === 'shoe') return Footprints
  if (row.type === 'bike') return Bike
  if (row.type === 'watch') return Watch
  return GEAR_ICONS[row.categoryKey] ?? Package
}

export function ItemIcon({ row, size = 'md' }: { row: Pick<InventoryRow, 'type' | 'categoryKey' | 'active'>, size?: 'md' | 'sm' }) {
  const Icon = iconOf(row)
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-[11px] ${size === 'md' ? 'h-10 w-10' : 'h-9 w-9'} ${row.active ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}
    >
      <Icon className={size === 'md' ? 'h-5 w-5' : 'h-[18px] w-[18px]'} />
    </span>
  )
}
