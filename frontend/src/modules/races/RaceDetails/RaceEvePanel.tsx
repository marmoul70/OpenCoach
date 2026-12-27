/**
 * Check-list de la veille de course, ouverte par la notification de 18 h (`?panel=eve`)
 * ou par la carte « Demain, ta course ». Cases cochées gardées sur l'appareil.
 */

import { Check, ClipboardCheck } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import type { Race } from '../types'
import { eveMeals, eveSections, loadChecked, saveChecked } from './raceEve'
import type { RaceDay } from './useRaceDay'

export function RaceEvePanel({ race, day, open, onClose }: { race: Race, day: RaceDay, open: boolean, onClose: () => void }) {
  const [checked, setChecked] = useState(() => loadChecked(race.id))
  const sections = eveSections({ trail: race.type === 'trail', day })
  const meals = eveMeals(day)
  const total = sections.reduce((sum, section) => sum + section.items.length, 0)
  const done = sections.reduce((sum, section) => sum + section.items.filter(item => checked.has(item.key)).length, 0)

  function toggle(key: string) {
    const next = new Set(checked)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setChecked(next)
    saveChecked(race.id, next)
  }

  return (
    <PagePanel open={open} eyebrow={race.name} title="La veille de ta course" onClose={onClose}>
      <div className="space-y-5">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-[var(--oc-text)]">
          <ClipboardCheck className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" />
          {done === total ? 'Tout est prêt. Bonne nuit, et bonne course !' : `${done} sur ${total} prêts`}
        </p>
        {sections.map(section => (
          <section key={section.title}>
            <h3 className="text-[15px] font-bold text-[var(--oc-text)]">{section.title}</h3>
            <ul className="mt-2 space-y-1.5">
              {section.items.map(item => {
                const on = checked.has(item.key)
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(item.key)}
                      className="flex w-full items-start gap-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3 text-left"
                    >
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border ${on ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-solid)] text-white' : 'border-[var(--oc-border-strong)]'}`}>
                        {on && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-[15px] ${on ? 'text-[var(--oc-muted)] line-through' : 'text-[var(--oc-text)]'}`}>{item.label}</span>
                        {item.detail && <span className="block text-[13px] text-[var(--oc-muted)]">{item.detail}</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {meals.length > 0 && (
          <section>
            <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Tes repas</h3>
            <ul className="mt-2 space-y-1.5">
              {meals.map(meal => (
                <li key={`${meal.label}-${meal.time}`} className="flex gap-3 text-[15px]">
                  <span className="w-14 shrink-0 font-semibold tabular-nums text-[var(--oc-text)]">{meal.time}</span>
                  <span className="text-[var(--oc-text-secondary)]">{meal.title} <span className="text-[13px] text-[var(--oc-muted)]">· {meal.label}</span></span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="text-[13px] text-[var(--oc-muted)]">Couche-toi à l’heure habituelle : une nuit agitée la veille ne change pas ta course, c’est le sommeil des nuits d’avant qui compte.</p>
      </div>
    </PagePanel>
  )
}
