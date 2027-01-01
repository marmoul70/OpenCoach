/**
 * Page Nutrition : la prochaine course d'abord (bilan par heure, frise des
 * prises, ce qu'il faut emporter), tes repères et tes repas d'avant course,
 * puis ton stock de produits face au besoin de la course.
 */

import { useEffect } from 'react'

import { useMinWidth } from '../../core/layout/useIsDesktop'
import { useAthleteProfile } from '../../core/profile'
import { ExpiringProducts } from '../budget/ExpiringProducts'
import { localToday, nextRace } from '../equipment/raceReady'
import { fetchRacePlan, type RaceFuel } from '../races/racePlanApi'
import { RaceMealsSection } from '../races/RaceDetails/RaceMealsSection'
import { useRaces } from '../races/raceStore'
import { needsByProduct } from './fuelPlan'
import { GoalsCard } from './GoalsCard'
import { RaceFuelHero } from './RaceFuelHero'
import { ProductsSection } from './stock/ProductsSection'
import { useRemembered } from '../../core/cache/remembered'

interface FuelState {
  raceId: string
  fuel: RaceFuel | null
  details: string[]
}

export function NutritionPage() {
  const profile = useAthleteProfile()
  const { races } = useRaces()
  const race = nextRace(races, localToday())
  const raceId = race?.id
  const [state, setState] = useRemembered<FuelState | null>(`race-fuel:${raceId ?? ''}`, null)
  const goals = JSON.stringify(profile.nutrition ?? {})

  useEffect(() => {
    if (!raceId) return
    let active = true
    fetchRacePlan(raceId)
      .then(plan => {
        if (active) setState({ raceId, fuel: plan.fuel ?? null, details: plan.sections.find(section => section.title === 'Alimentation')?.items ?? [] })
      })
      .catch(() => { if (active) setState({ raceId, fuel: null, details: [] }) })
    return () => { active = false }
    // Recalculé quand les repères changent.
  }, [raceId, goals, setState])

  const current = state && state.raceId === raceId ? state : null
  const wide = useMinWidth(1024)
  const side = (
    <>
      <GoalsCard nutrition={profile.nutrition ?? {}} />
      {race && <RaceMealsSection raceId={race.id} startTime={race.startTime} />}
    </>
  )

  return (
    <main className="oc-page-shell">
      <h1 className="oc-page-title">Nutrition</h1>

      <div className="mt-4 space-y-3 lg:mt-5 lg:space-y-5">
        {race ? (
          <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr] lg:gap-5">
            <RaceFuelHero race={race} fuel={current ? current.fuel : undefined} details={current?.details ?? []} />
            {/* Téléphone : le stock vient avant les repères et les repas (voir plus bas). */}
            {wide && <div className="flex flex-col gap-5">{side}</div>}
          </div>
        ) : side}
        <ExpiringProducts />
        <ProductsSection needs={needsByProduct(current?.fuel ?? null)} />
        {race && !wide && side}
      </div>
    </main>
  )
}
