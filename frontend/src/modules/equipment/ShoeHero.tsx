/** Carte nuit : les deux paires préférées, kilomètres et usure. */

import { Footprints, Star } from 'lucide-react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { fullName, type InventoryRow } from './inventory'
import { km, wearNote } from './wear'

function Shoe({ row, onOpen }: { row: InventoryRow, onOpen: () => void }) {
  const worn = row.status !== 'ok'
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block min-w-0 flex-1 rounded-[14px] bg-white/[0.07] px-4 py-3.5 text-left transition hover:bg-white/[0.11]"
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white/10"><Footprints className="h-[18px] w-[18px]" /></span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-bold">{fullName(row)}</span>
          <span className="flex items-center gap-1 text-[13px] text-[var(--oc-night-text-3)]"><Star className="h-3 w-3 fill-current" aria-hidden="true" />Préférée · {row.category}</span>
        </span>
      </span>
      <span className="mt-3.5 block text-[34px] font-extrabold leading-none tracking-[-0.04em] tabular-nums lg:text-[40px]">
        {km(row.distanceKm ?? 0)}<span className="text-[16px] tracking-normal text-[var(--oc-night-accent)]"> / {km(row.limitKm ?? 0)} km</span>
      </span>
      <span aria-hidden="true" className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-white/[0.14]">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (row.wear ?? 0) * 100)}%`, background: worn ? '#ff9a4d' : '#a9bcff' }} />
      </span>
      <span className={`mt-2 block text-[13px] ${worn ? 'font-semibold text-[var(--oc-night-warm)]' : 'text-[var(--oc-night-text-3)]'}`}>{wearNote(row)}</span>
    </button>
  )
}

export function ShoeHero({ shoes, yearKm, onOpen }: { shoes: InventoryRow[], yearKm: number | null, onOpen: (row: InventoryRow) => void }) {
  return (
    <section
      aria-label="Tes chaussures préférées"
      className="oc-night-glow oc-watermarked h-full rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6"
    >
      <NightWatermark motif="tread" />
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold">Tes chaussures</h2>
        {yearKm !== null && <p className="text-[13px] text-[var(--oc-night-text-3)]">{km(yearKm)} km sur tes paires</p>}
      </div>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
        {shoes.map(row => <Shoe key={row.key} row={row} onOpen={() => onOpen(row)} />)}
      </div>
    </section>
  )
}
