/**
 * « Tes repas avant la course » : menu simple des 48 h avant le départ,
 * déplié d'office la dernière semaine.
 */

import { ChevronDown, Utensils } from 'lucide-react'
import { useEffect, useState } from 'react'

import { fetchRaceMeals, type RaceMeal, type RaceMeals } from '../raceMealsApi'

function clock(value: string) {
  const [hours, minutes] = value.split(':')
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`
}

function dayName(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

function MealRow({ meal }: { meal: RaceMeal }) {
  return (
    <li className="flex gap-3 border-t border-[var(--oc-border)] py-3 first:border-t-0">
      <span className="w-[62px] shrink-0 text-[14px] font-bold tabular-nums text-[var(--oc-accent)]">{clock(meal.time)}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-[var(--oc-text)]">
          {meal.title}
          {meal.last_meal && (
            <span className="ml-2 inline-block rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">dernier repas</span>
          )}
        </p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[14px] text-[var(--oc-text-secondary)]">
          {meal.foods.map(food => <li key={food}>{food}</li>)}
        </ul>
        {meal.tip && <p className="mt-1 text-[13px] text-[var(--oc-muted)]">{meal.tip}</p>}
        {meal.swap && <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">Sinon : {meal.swap}.</p>}
      </div>
    </li>
  )
}

export function RaceMealsSection({ raceId, startTime }: { raceId: string, startTime?: string | null }) {
  const [menu, setMenu] = useState<RaceMeals | null>(null)
  const [choice, setChoice] = useState<boolean | null>(null)

  useEffect(() => {
    let active = true
    fetchRaceMeals(raceId)
      .then(value => { if (active) setMenu(value) })
      .catch(() => { if (active) setMenu(null) })
    return () => { active = false }
  }, [raceId, startTime])

  if (!menu) return null
  const open = choice ?? menu.days_until <= 7

  return (
    <section aria-label="Tes repas avant la course" className="rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-start gap-3">
        <Utensils className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold text-[var(--oc-text)]">Tes repas avant la course</h2>
          <p className="mt-0.5 text-[14px] text-[var(--oc-text-secondary)]">{menu.summary}</p>
          {menu.start_assumed && (
            <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">Départ supposé à 8 h : indique l’heure de départ sur la page de la course pour caler les repas.</p>
          )}
        </div>
      </div>

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setChoice(!open)}
        className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-[9px] px-2 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]"
      >
        {open ? 'Masquer le menu' : 'Voir le menu'}
        <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="mt-2 space-y-4">
          {menu.days.map(day => (
            <div key={day.date}>
              <h3 className="text-[14px] font-bold text-[var(--oc-text)]">
                {day.label} <span className="font-medium text-[var(--oc-muted)]">· {dayName(day.date)}</span>
              </h3>
              <p className="text-[13px] text-[var(--oc-muted)]">{day.advice}</p>
              <ul className="mt-1">
                {day.meals.map(meal => <MealRow key={meal.time + meal.title} meal={meal} />)}
              </ul>
            </div>
          ))}
          <ul className="list-disc space-y-1 rounded-[10px] bg-[var(--oc-surface-muted)] py-2.5 pl-7 pr-3 text-[13px] text-[var(--oc-text-secondary)]">
            {menu.weight_assumed && <li>Quantités pour 70 kg : indique ton poids dans ton profil pour les ajuster.</li>}
            {menu.notes.map(note => <li key={note}>{note}</li>)}
          </ul>
        </div>
      )}
    </section>
  )
}
