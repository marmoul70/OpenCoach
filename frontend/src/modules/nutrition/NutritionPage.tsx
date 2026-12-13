/**
 * Page Nutrition : objectifs par heure (glucides, eau, sodium) et produits
 * de course, sortis du profil sportif, avec les quantités prévues pour la
 * prochaine course.
 */

import { CardWatermark } from '../../components/ui/CardWatermark'
import { ChevronRight, Flag } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useAthleteProfile } from '../../core/profile'
import { PageHeader } from '../../design-system/components/PageHeader'
import { ExpiringProducts } from '../budget/ExpiringProducts'
import { AthleteNutritionSection } from '../profile/sections/AthleteNutritionSection'
import { NutritionProductsSection } from '../profile/sections/NutritionProductsSection'
import { fetchRacePlan } from '../races/racePlanApi'
import { RaceMealsSection } from '../races/RaceDetails/RaceMealsSection'
import { openRacePage } from '../races/raceRoute'
import { useRaces } from '../races/raceStore'

function NextRaceNutrition() {
  const { races } = useRaces()
  const today = new Date().toISOString().slice(0, 10)
  const next = races
    .filter(race => race.status === 'planned' && race.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const [items, setItems] = useState<string[] | null>(null)

  const nextId = next?.id

  useEffect(() => {
    if (!nextId) return
    let active = true
    fetchRacePlan(nextId)
      .then(plan => {
        if (active) setItems(plan.sections.find(section => section.title === 'Alimentation')?.items ?? [])
      })
      .catch(() => { if (active) setItems([]) })
    return () => { active = false }
  }, [nextId])

  if (!next) return null
  return (
    <>
    <section aria-label="Prochaine course" className="oc-watermarked rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
      <CardWatermark variant="waves" rhythm="calm" />
      <button type="button" onClick={() => openRacePage(next.id)} className="flex w-full items-center gap-3 text-left">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <Flag className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium text-[var(--oc-muted)]">Pour ta prochaine course</span>
          <span className="block truncate text-[17px] font-bold text-[var(--oc-text)]">{next.name}</span>
        </span>
        <ChevronRight className="h-4 w-4 text-[var(--oc-muted-soft)]" aria-hidden="true" />
      </button>
      {items === null && <p className="mt-3 text-[14px] text-[var(--oc-muted)]">Calcul des quantités…</p>}
      {items !== null && items.length === 0 && (
        <p className="mt-3 text-[14px] text-[var(--oc-muted)]">Course trop courte pour un plan d’alimentation.</p>
      )}
      {items !== null && items.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] text-[var(--oc-text-secondary)]">
          {items.map(item => <li key={item}>{item}</li>)}
        </ul>
      )}
    </section>
    <RaceMealsSection raceId={next.id} startTime={next.startTime} />
    </>
  )
}

export function NutritionPage() {
  const profile = useAthleteProfile()

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1120px] space-y-3 px-3 py-4 sm:px-5 lg:py-5">
        <PageHeader
          eyebrow="Ton ravitaillement"
          title="Nutrition"
          description="Tes repères par heure et tes produits : le coach calcule ce qu’il faut emporter pour chaque course."
        />
        <ExpiringProducts />
        <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
          <div className="space-y-3">
            <AthleteNutritionSection nutrition={profile.nutrition} />
            <NextRaceNutrition />
          </div>
          <NutritionProductsSection />
        </div>
      </div>
    </main>
  )
}
