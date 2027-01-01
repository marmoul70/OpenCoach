/**
 * « Tes repas avant la course » : menu simple des 48 h avant le départ,
 * ouvert dans un panneau latéral.
 */

import { ChevronRight, Flag, Utensils } from 'lucide-react'
import { useEffect, useState } from 'react'

import { SidePanel } from '../../../components/ui/SidePanel'
import { fetchRaceMeals, lastMeals, type RaceMeal, type RaceMeals } from '../raceMealsApi'
import { clock } from './raceTiles'
import { useRemembered } from '../../../core/cache/remembered'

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

/** Le menu complet, dans un panneau. */
export function RaceMealsView({ menu }: { menu: RaceMeals }) {
  return (
    <>
      <p className="px-1 text-[14px] text-[var(--oc-text-secondary)]">{menu.summary}</p>
      {menu.start_assumed && (
        <p className="mt-1 px-1 text-[13px] text-[var(--oc-muted)]">Départ supposé à 8 h : indique l’heure de départ sur la page de la course pour caler les repas.</p>
      )}
      <div className="mt-3 space-y-3">
        {menu.days.map(day => (
          <div key={day.date} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 pb-1">
            <h3 className="text-[15px] font-bold text-[var(--oc-text)]">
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
    </>
  )
}

/** Carte à toucher (page Nutrition) ; la page d'une course a sa propre tuile. */
export function RaceMealsSection({ raceId, startTime }: { raceId: string, startTime?: string | null }) {
  const [menu, setMenu] = useRemembered<RaceMeals | null>(`race-meals:${raceId}`, null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchRaceMeals(raceId)
      .then(value => { if (active) setMenu(value) })
      .catch(() => { if (active) setMenu(null) })
    return () => { active = false }
  }, [raceId, startTime, setMenu])

  if (!menu) return null
  const steps = lastMeals(menu, startTime)

  return (
    <section aria-label="Tes repas avant la course" className="h-full">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Tes repas avant la course : voir le menu"
        onClick={() => setOpen(true)}
        className="block h-full w-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:bg-[var(--oc-surface-muted)]"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tes repas avant la course</span>
          <span className="flex shrink-0 items-center gap-0.5 text-[14px] font-semibold text-[var(--oc-accent)]">Le menu<ChevronRight className="h-4 w-4" aria-hidden="true" /></span>
        </span>
        <span className="mt-3.5 block">
          {steps.map((step, index) => (
            <span key={step.time + step.title} className={`relative flex items-start gap-3 ${index < steps.length - 1 ? 'pb-3.5' : ''}`}>
              {index < steps.length - 1 && <i aria-hidden="true" className="absolute bottom-0 left-[17px] top-9 w-0.5 bg-[var(--oc-border)]" />}
              <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${step.start ? 'bg-[var(--oc-accent-solid)] text-white' : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}>
                {step.start ? <Flag className="h-4 w-4" /> : <Utensils className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{clock(step.time)}</span>
                <span className="block text-[15px] font-semibold leading-snug text-[var(--oc-text)]">{step.title}</span>
                {step.detail && <span className="block text-[13px] text-[var(--oc-muted)]">{step.detail}</span>}
              </span>
            </span>
          ))}
        </span>
      </button>

      {open && (
        <SidePanel open eyebrow="Nutrition" title="Tes repas avant la course" onClose={() => setOpen(false)}>
          <RaceMealsView menu={menu} />
        </SidePanel>
      )}
    </section>
  )
}
