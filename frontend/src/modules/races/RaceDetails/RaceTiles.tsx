/** « Le jour J » : six tuiles à lire d'un coup d'œil ; chacune ouvre son détail dans un panneau. */

import { Backpack, CloudSun, Droplet, MountainSnow, Route, Utensils, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { RingGauge } from '../../../components/charts/RingGauge'
import { PagePanel } from '../../../components/ui/DetailPanel'
import type { Race } from '../types'
import { RaceGearView } from './RaceGearView'
import { RaceMealsView } from './RaceMealsSection'
import { RacePlanSections } from './RacePlanSections'
import { RaceWeatherView } from './RaceWeatherView'
import { fuelTile, gearTile, mealTile, passagesTile, strategyTile, weatherTile, type TileText } from './raceTiles'
import type { RaceDay } from './useRaceDay'


type TileKey = 'passages' | 'strategy' | 'fuel' | 'gear' | 'weather' | 'meal'

function openNutritionPage() {
  window.history.pushState(null, '', '/nutrition')
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0 })
}

function Tile({ icon: Icon, text, loading, onOpen }: { icon: LucideIcon, text: TileText, loading: boolean, onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-busy={loading || undefined}
      disabled={loading}
      onClick={onOpen}
      className="flex min-w-0 flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3.5 text-left transition hover:border-[var(--oc-border-strong)]"
    >
      <span className="flex h-[46px] w-full items-start justify-between">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
        </span>
        {!loading && text.share !== undefined && <RingGauge value={text.share} size={44} stroke={6} sweep={360} />}
      </span>
      <span className="mt-1.5 text-[13px] text-[var(--oc-muted)]">{text.label}</span>
      {loading
        ? <span aria-label="Chargement" className="mt-1.5 h-[18px] w-20 animate-pulse rounded bg-[var(--oc-surface-muted)]" />
        : (
            <>
              <span className="text-[18px] font-extrabold leading-[1.25] tabular-nums tracking-[-0.03em] text-[var(--oc-text)] min-[380px]:text-[19px]">{text.value}</span>
              <span className={`mt-0.5 text-[13px] leading-[1.35] ${text.warn ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-muted)]'}`}>{text.hint}</span>
            </>
          )}
    </button>
  )
}

export function RaceTiles({ race, day, onOpenPassages }: {
  race: Race
  day: RaceDay
  /** Tronçons : le panneau vit avec la carte du parcours (un tronçon touché s'y repère). */
  onOpenPassages: () => void
}) {
  const [open, setOpen] = useState<TileKey | null>(null)
  const plan = day.plan ?? null
  const tiles: { key: TileKey, icon: LucideIcon, text: TileText, loading: boolean }[] = [
    { key: 'passages', icon: Route, text: passagesTile(day.course ?? null), loading: day.course === undefined },
    { key: 'strategy', icon: MountainSnow, text: strategyTile(plan), loading: day.plan === undefined },
    { key: 'fuel', icon: Droplet, text: fuelTile(plan), loading: day.plan === undefined },
    { key: 'gear', icon: Backpack, text: gearTile(day.gear ?? null), loading: day.gear === undefined },
    { key: 'weather', icon: CloudSun, text: weatherTile(day.weather ?? null), loading: day.weather === undefined },
    { key: 'meal', icon: Utensils, text: mealTile(day.meals ?? null), loading: day.meals === undefined },
  ]
  const missing = <p className="text-[14px] text-[var(--oc-muted)]">Ces conseils sont indisponibles pour le moment. Réessaie plus tard.</p>

  const panels: Record<Exclude<TileKey, 'passages'>, { title: string, body: ReactNode }> = {
    strategy: {
      title: 'Stratégie',
      body: plan ? <RacePlanSections plan={plan} titles={['Stratégie', 'Intensité', 'Derniers jours', 'À tester']} /> : missing,
    },
    fuel: {
      title: 'Ravitaillement',
      body: (
        <div className="space-y-3">
          {!plan ? missing : plan.fuel
            ? <RacePlanSections plan={plan} titles={['Alimentation']} />
            : (
                <p className="text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
                  {plan.recommended_time_minutes
                    ? 'Pour un effort de moins de 1 h 15, l’eau suffit : pars bien alimenté et bois selon ta soif.'
                    : 'Ajoute un objectif de temps à la course, ou ta VMA dans ton profil : les quantités en dépendent.'}
                </p>
              )}
          <button type="button" onClick={openNutritionPage} className="min-h-11 w-full rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] enabled:active:scale-[0.96]">
            Ouvrir mes produits
          </button>
        </div>
      ),
    },
    gear: {
      title: 'Matériel',
      body: (
        <div className="space-y-5">
          {day.gear ? <RaceGearView gear={day.gear} /> : missing}
          {plan && <RacePlanSections plan={plan} titles={['Matériel']} />}
        </div>
      ),
    },
    weather: { title: 'Météo', body: <RaceWeatherView data={day.weather ?? null} /> },
    meal: { title: 'Tes repas avant la course', body: day.meals ? <RaceMealsView menu={day.meals} /> : missing },
  }

  return (
    <section aria-label="Le jour J">
      <h2 className="mb-2.5 px-1 text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Le jour J</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4">
        {tiles.map(({ key, icon, text, loading }) => (
          <Tile key={key} icon={icon} text={text} loading={loading} onOpen={() => (key === 'passages' ? onOpenPassages() : setOpen(key))} />
        ))}
      </div>
      {open && open !== 'passages' && (
        <PagePanel key={open} eyebrow={race.name} title={panels[open].title} onClose={() => setOpen(null)}>
          {panels[open].body}
        </PagePanel>
      )}
    </section>
  )
}
