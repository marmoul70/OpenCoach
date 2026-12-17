/**
 * Pastille d'un élément : initiales de la marque sur une teinte propre au
 * type, avec l'icône du type en coin. Les vrais logos ne sont pas repris
 * (marques déposées, et aucune image extérieure n'est chargée).
 */

import { Backpack, Bike, Footprints, Watch } from 'lucide-react'

import { monogram, type ItemType } from './inventory'

const LOOK: Record<ItemType, { tile: string, Icon: typeof Bike }> = {
  shoe: { tile: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]', Icon: Footprints },
  bike: { tile: 'bg-[color-mix(in_srgb,var(--oc-zone-4)_14%,transparent)] text-[var(--oc-zone-4)]', Icon: Bike },
  watch: { tile: 'bg-[var(--oc-nav-bg)] text-white', Icon: Watch },
  gear: { tile: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]', Icon: Backpack },
}

export function BrandBadge({ type, brand, name, muted = false }: { type: ItemType, brand: string, name: string, muted?: boolean }) {
  const { tile, Icon } = LOOK[type]
  return (
    <span aria-hidden="true" className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${tile} ${muted ? 'opacity-50' : ''}`}>
      <span className="text-[15px] font-extrabold tracking-[-0.02em]">{monogram(brand, name)}</span>
      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--oc-surface)] text-[var(--oc-muted)] ring-1 ring-[var(--oc-border)]">
        <Icon className="h-3 w-3" />
      </span>
    </span>
  )
}
