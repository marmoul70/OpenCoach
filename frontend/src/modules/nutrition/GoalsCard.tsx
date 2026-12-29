/** « Tes repères par heure » : glucides, eau et sodium que tu supportes, modifiés dans un panneau. */

import { Cookie, Droplet, Pencil, Sparkles } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { updateAthleteProfile } from '../../core/profile'
import type { AthleteNutrition } from '../../core/profile/types'
import { parseOptionalNumber } from '../../lib/number'
import { NumberField } from './NumberField'
import { DEFAULT_GOALS } from './fuelPlan'

const GOALS = [
  { key: 'carbohydratesPerHour', label: 'Glucides', unit: 'g/h', Icon: Cookie, fallback: DEFAULT_GOALS.carbs },
  { key: 'fluidsPerHour', label: 'Eau', unit: 'ml/h', Icon: Droplet, fallback: DEFAULT_GOALS.fluids },
  { key: 'sodiumPerHour', label: 'Sodium', unit: 'mg/h', Icon: Sparkles, fallback: DEFAULT_GOALS.sodium },
] as const

type GoalKey = (typeof GOALS)[number]['key']

function GoalsForm({ nutrition, onDone }: { nutrition: AthleteNutrition, onDone: () => void }) {
  const { toast } = useToast()
  const [values, setValues] = useState<Record<GoalKey, string>>(() => ({
    carbohydratesPerHour: nutrition.carbohydratesPerHour?.toString() ?? '',
    fluidsPerHour: nutrition.fluidsPerHour?.toString() ?? '',
    sodiumPerHour: nutrition.sodiumPerHour?.toString() ?? '',
  }))

  async function save() {
    try {
      await updateAthleteProfile(current => ({
        ...current,
        nutrition: {
          carbohydratesPerHour: parseOptionalNumber(values.carbohydratesPerHour),
          fluidsPerHour: parseOptionalNumber(values.fluidsPerHour),
          sodiumPerHour: parseOptionalNumber(values.sodiumPerHour),
        },
      }))
      toast({ type: 'success', title: 'Repères enregistrés' })
      onDone()
    } catch (error) {
      toast({ type: 'error', title: 'Enregistrement impossible', message: error instanceof Error ? error.message : '' })
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void save() }} className="space-y-4">
      <p className="text-[14px] text-[var(--oc-text-secondary)]">
        Ce que tu supportes bien pendant l’effort, par heure. Le coach s’en sert pour les sorties longues et les quantités de chaque course.
      </p>
      {GOALS.map(goal => (
        <NumberField
          key={goal.key}
          label={goal.label}
          unit={goal.unit}
          value={values[goal.key]}
          onChange={value => setValues(current => ({ ...current, [goal.key]: value }))}
        />
      ))}
      <p className="text-[13px] text-[var(--oc-muted)]">Laissé vide : le coach prend {DEFAULT_GOALS.carbs} g de glucides, {DEFAULT_GOALS.fluids} ml d’eau et {DEFAULT_GOALS.sodium} mg de sodium par heure.</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="h-11 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-text)] enabled:active:scale-[0.96]">Annuler</button>
        <button type="submit" className="h-11 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] enabled:active:scale-[0.96]">Enregistrer</button>
      </div>
    </form>
  )
}

export function GoalsCard({ nutrition }: { nutrition: AthleteNutrition }) {
  const [editing, setEditing] = useState(false)
  const missing = GOALS.filter(goal => nutrition[goal.key] == null)

  return (
    <section aria-label="Tes repères par heure" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tes repères par heure</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">Ce que tu supportes bien pendant l’effort.</p>
        </div>
        <button type="button" onClick={() => setEditing(true)} className="oc-tap flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[var(--oc-accent)]">
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />Modifier
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {GOALS.map(({ key, label, unit, Icon }) => {
          const value = nutrition[key]
          return (
            <div key={key} className="min-w-0 rounded-[12px] bg-[var(--oc-surface-muted)] p-3">
              <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Icon className="h-4 w-4" /></span>
              <p className={`mt-2 whitespace-nowrap text-[22px] font-extrabold leading-tight tracking-[-0.03em] tabular-nums ${value == null ? 'text-[var(--oc-muted)]' : 'text-[var(--oc-text)]'}`}>
                {value == null ? '—' : value.toLocaleString('fr-FR')}
                {value != null && <span className="text-[13px] font-semibold tracking-normal text-[var(--oc-muted)]"> {unit}</span>}
              </p>
              <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
            </div>
          )
        })}
      </div>
      {missing.length > 0 && (
        <p className="mt-2.5 text-[13px] font-semibold text-[var(--oc-zone-4)]">
          {missing.map(goal => goal.label).join(', ').replace(/, ([^,]*)$/, ' et $1')} à renseigner : le coach prend {missing.map(goal => `${goal.fallback} ${goal.unit}`).join(', ').replace(/, ([^,]*)$/, ' et $1')}.
        </p>
      )}
      {editing && (
        <PagePanel eyebrow="Nutrition" title="Tes repères par heure" onClose={() => setEditing(false)}>
          <GoalsForm nutrition={nutrition} onDone={() => setEditing(false)} />
        </PagePanel>
      )}
    </section>
  )
}
