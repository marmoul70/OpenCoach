/**
 * Matériel d'une course, dans le panneau de la tuile : ce qui manque d'abord,
 * puis ce que l'athlète possède déjà (page Matériel).
 */

import { Check } from 'lucide-react'

import { RingGauge } from '../../../components/charts/RingGauge'
import type { RaceGear, RaceGearItem } from '../../../core/equipment/gearApi'
import { gearTile } from './raceTiles'

function openEquipmentPage() {
  window.history.pushState(null, '', '/equipment')
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0 })
}

function GearRow({ item }: { item: RaceGearItem }) {
  const owned = item.owned.length > 0
  return (
    <li className="flex items-start gap-3 border-t border-[var(--oc-border)] py-3">
      {owned ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] text-white">
          <Check className="h-4 w-4" strokeWidth={3} aria-label="Possédé" />
        </span>
      ) : (
        <span role="img" aria-label="À prévoir" className="h-6 w-6 shrink-0 rounded-full border-2 border-[var(--oc-border-strong)]" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">
          {item.label}
          {item.often_mandatory && (
            <span className="ml-2 inline-block rounded-full bg-[var(--oc-warning-soft)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-warning)]">souvent obligatoire</span>
          )}
        </p>
        <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
          {owned ? `${item.owned.join(', ')} · ` : ''}{item.reason}
        </p>
      </div>
    </li>
  )
}

export function RaceGearView({ gear }: { gear: RaceGear }) {
  const tile = gearTile(gear)
  const isMissing = (item: RaceGearItem) => item.owned.length === 0
  const groups = [
    { title: 'À prévoir', items: gear.items.filter(item => isMissing(item) && item.level !== 'useful') },
    { title: 'Utile, sans obligation', items: gear.items.filter(item => isMissing(item) && item.level === 'useful') },
    { title: 'Déjà dans ton matériel', items: gear.items.filter(item => !isMissing(item)) },
  ].filter(group => group.items.length > 0)

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4 rounded-[14px] bg-[var(--oc-surface-muted)] p-4">
        {tile.share !== undefined && <RingGauge value={tile.share} size={58} stroke={7} sweep={360} track="var(--oc-border)" />}
        <div className="min-w-0">
          <p className="text-[20px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">{tile.value}</p>
          <p className="text-[13px] text-[var(--oc-muted)]">
            {gear.weather_used ? 'D’après le parcours, la durée estimée et la météo prévue.' : 'D’après le parcours, la durée estimée et la saison.'}
          </p>
        </div>
      </div>

      {groups.map(group => (
        <section key={group.title} aria-label={group.title}>
          <h3 className="pb-2.5 text-[15px] font-bold text-[var(--oc-text)]">{group.title}</h3>
          <ul>{group.items.map(item => <GearRow key={item.category} item={item} />)}</ul>
        </section>
      ))}

      <p className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2 text-[13px] text-[var(--oc-text-secondary)]">
        Le règlement de la course fait foi : vérifie sa liste de matériel obligatoire.
      </p>
      <button type="button" onClick={openEquipmentPage} className="min-h-11 w-full rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] enabled:active:scale-[0.96]">
        Ouvrir mon matériel
      </button>
    </div>
  )
}
