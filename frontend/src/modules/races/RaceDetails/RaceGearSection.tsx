/**
 * « Matériel conseillé » : ce qu'il faut emporter pour cette course,
 * coché quand l'athlète le possède (page Matériel).
 */

import { Check, Circle } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchRaceGear, type GearLevel, type RaceGear } from '../../../core/equipment/gearApi'

const LEVELS: { level: GearLevel, title: string }[] = [
  { level: 'essential', title: 'Indispensable' },
  { level: 'advised', title: 'Conseillé' },
  { level: 'useful', title: 'Utile' },
]

function openEquipmentPage() {
  window.history.pushState(null, '', '/equipment')
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0 })
}

export function RaceGearSection({ raceId }: { raceId: string }) {
  const [gear, setGear] = useState<RaceGear | null>(null)

  useEffect(() => {
    let active = true
    fetchRaceGear(raceId)
      .then(value => { if (active) setGear(value) })
      .catch(() => { if (active) setGear(null) })
    return () => { active = false }
  }, [raceId])

  if (!gear || gear.items.length === 0) return null
  const missing = gear.items.filter(item => item.owned.length === 0 && item.level !== 'useful').length
  const anyMandatory = gear.items.some(item => item.often_mandatory)

  return (
    <section aria-label="Matériel conseillé" className="rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[var(--oc-text)]">Matériel conseillé</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">
            {gear.weather_used ? 'D’après le parcours, la durée estimée et la météo prévue.' : 'D’après le parcours, la durée estimée et la saison.'}
            {missing > 0 ? ` ${missing} élément${missing > 1 ? 's' : ''} à prévoir.` : ' Tu as tout l’essentiel.'}
          </p>
        </div>
        <button type="button" onClick={openEquipmentPage} className="h-9 shrink-0 rounded-[9px] px-3 text-[13px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]">
          Mon matériel
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {LEVELS.map(({ level, title }) => {
          const items = gear.items.filter(item => item.level === level)
          if (items.length === 0) return null
          return (
            <div key={level}>
              <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">{title}</h3>
              <ul className="mt-1 space-y-1">
                {items.map(item => {
                  const owned = item.owned.length > 0
                  return (
                    <li key={item.category} className="flex items-start gap-2.5 rounded-[10px] px-1 py-1.5">
                      {owned ? (
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent)] text-white">
                          <Check className="h-3.5 w-3.5" aria-label="Possédé" />
                        </span>
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--oc-border-strong)]" aria-label="À prévoir" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-[var(--oc-text)]">
                          {item.label}
                          {item.often_mandatory && (
                            <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-warning)]">souvent obligatoire</span>
                          )}
                        </p>
                        <p className="text-[13px] text-[var(--oc-text-secondary)]">
                          {owned ? `${item.owned.join(', ')} · ` : ''}{item.reason}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>

      {anyMandatory && (
        <p className="mt-3 rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2 text-[13px] text-[var(--oc-text-secondary)]">
          Le règlement de la course fait foi : vérifie sa liste de matériel obligatoire.
        </p>
      )}
    </section>
  )
}
