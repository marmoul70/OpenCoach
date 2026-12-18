/** Cartes de côté : inscriptions des courses à venir, prix du kilomètre des chaussures. */

import { Flag, Footprints } from 'lucide-react'
import type { ReactNode } from 'react'

import { formatDay, formatEuros, openBudgetPanel, type BudgetItem } from '../../core/budget/budgetStore'
import { isPriced } from './budgetMath'

function Line({ item, icon, detail, value, hint }: { item: BudgetItem, icon: ReactNode, detail: string, value: string | null, hint?: string }) {
  return (
    <li className="border-t border-[var(--oc-border)] first:border-t-0">
      <button
        type="button"
        onClick={() => item.ref_id && openBudgetPanel({ mode: 'item', kind: item.kind, refId: item.ref_id })}
        className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
      >
        <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${item.active ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-[14px] font-semibold leading-snug text-[var(--oc-text)]">{item.name}</span>
          <span className="block text-[13px] text-[var(--oc-muted)]">{detail}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-[15px] font-bold tabular-nums ${value === null ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]'}`}>{value ?? 'Ajouter'}</span>
          {hint && <span className="block text-[13px] text-[var(--oc-muted)]">{hint}</span>}
        </span>
      </button>
    </li>
  )
}

function Card({ label, title, aside, intro, children }: { label: string, title: string, aside?: string, intro: string, children: ReactNode }) {
  return (
    <section aria-label={label} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 pb-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{title}</h2>
        {aside && <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{aside}</span>}
      </div>
      <p className="mb-1 text-[13px] text-[var(--oc-muted)]">{intro}</p>
      <ul>{children}</ul>
    </section>
  )
}

export function RaceFees({ races }: { races: BudgetItem[] }) {
  if (races.length === 0) return null
  const paid = races.filter(isPriced)
  const total = paid.reduce((sum, item) => sum + item.total_eur, 0)
  return (
    <Card label="Tes inscriptions" title="Tes inscriptions" aside={total > 0 ? formatEuros(total) : undefined} intro={paid.length === races.length ? 'Toutes payées.' : `${paid.length} sur ${races.length} avec leur tarif.`}>
      {races.map(item => (
        <Line key={item.ref_id} item={item} icon={<Flag className="h-[18px] w-[18px]" />} detail={item.event_date ? formatDay(item.event_date) : ''} value={isPriced(item) ? formatEuros(item.total_eur) : null} />
      ))}
    </Card>
  )
}

export function ShoeCost({ shoes }: { shoes: BudgetItem[] }) {
  if (shoes.length === 0) return null
  return (
    <Card label="Le prix du kilomètre" title="Le prix du kilomètre" aside="chaussures" intro="Plus tu cours avec une paire, moins chaque kilomètre coûte.">
      {shoes.map(item => (
        <Line
          key={item.ref_id}
          item={item}
          icon={<Footprints className="h-[18px] w-[18px]" />}
          detail={[item.detail, formatEuros(item.total_eur), item.active ? null : 'rangée'].filter(Boolean).join(' · ')}
          value={formatEuros(Math.round((item.cost_per_km ?? 0) * 100) / 100)}
          hint="par km"
        />
      ))}
    </Card>
  )
}
