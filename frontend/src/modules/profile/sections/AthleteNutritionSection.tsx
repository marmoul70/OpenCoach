import {
  Gauge,
  Utensils,
} from 'lucide-react'

import {
  useState,
} from 'react'

import {
  updateAthleteProfile,
} from '../../../core/profile'

import {
  parseOptionalNumber,
} from '../../../lib/number'

import {
  AthleteSection,
  ModernNumberField,
} from './shared'


interface AthleteNutritionSectionProps {
  nutrition: {
    carbohydratesPerHour?: number
    fluidsPerHour?: number
    sodiumPerHour?: number
  }
}


export function AthleteNutritionSection({
  nutrition,
}: AthleteNutritionSectionProps) {
  const [
    editing,
    setEditing,
  ] = useState(false)

  const [
    saved,
    setSaved,
  ] = useState(false)

  const [
    carbohydrates,
    setCarbohydrates,
  ] = useState(
    nutrition
      .carbohydratesPerHour
      ?.toString()
    ?? '',
  )

  const [
    fluids,
    setFluids,
  ] = useState(
    nutrition
      .fluidsPerHour
      ?.toString()
    ?? '',
  )

  const [
    sodium,
    setSodium,
  ] = useState(
    nutrition
      .sodiumPerHour
      ?.toString()
    ?? '',
  )


  async function handleSave() {
    await updateAthleteProfile(
      current => ({
        ...current,

        nutrition: {
          carbohydratesPerHour:
            parseOptionalNumber(
              carbohydrates,
            ),

          fluidsPerHour:
            parseOptionalNumber(
              fluids,
            ),

          sodiumPerHour:
            parseOptionalNumber(
              sodium,
            ),
        },
      }),
    )

    setEditing(false)
    setSaved(true)

    window.setTimeout(
      () => setSaved(false),
      2000,
    )
  }


  function handleCancel() {
    setCarbohydrates(
      nutrition
        .carbohydratesPerHour
        ?.toString()
      ?? '',
    )

    setFluids(
      nutrition
        .fluidsPerHour
        ?.toString()
      ?? '',
    )

    setSodium(
      nutrition
        .sodiumPerHour
        ?.toString()
      ?? '',
    )

    setEditing(false)
  }


  return (
    <AthleteSection
      title="Nutrition"
      description="Stratégie d'apport pendant l'effort"
      icon={
        <Utensils
          className="h-4 w-4"
        />
      }
      editing={editing}
      saved={saved}
      onEdit={() =>
        setEditing(true)
      }
      onCancel={handleCancel}
      onSave={handleSave}
    >
      {editing ? (
        <div
          className="
            grid
            gap-3
            sm:grid-cols-3
          "
        >
          <ModernNumberField
            label="Glucides"
            value={
              carbohydrates
            }
            onChange={
              setCarbohydrates
            }
            unit="g/h"
          />

          <ModernNumberField
            label="Hydratation"
            value={fluids}
            onChange={
              setFluids
            }
            unit="ml/h"
          />

          <ModernNumberField
            label="Sodium"
            value={sodium}
            onChange={
              setSodium
            }
            unit="mg/h"
          />
        </div>
      ) : (
        <div
          className="
            grid
            grid-cols-3
            gap-2
          "
        >
          <NutritionMetric
            label="Glucides"
            value={
              carbohydrates
              || '—'
            }
            unit="g/h"
            description="Énergie"
          />

          <NutritionMetric
            label="Hydratation"
            value={
              fluids
              || '—'
            }
            unit="ml/h"
            description="Liquides"
          />

          <NutritionMetric
            label="Sodium"
            value={
              sodium
              || '—'
            }
            unit="mg/h"
            description="Électrolytes"
          />
        </div>
      )}


      {!editing && (
        <div
          className="
            mt-3
            flex
            items-start
            gap-2
            rounded-[9px]
            bg-emerald-50/60
            px-3
            py-2.5
            dark:bg-emerald-500/[0.05]
          "
        >
          <Gauge
            className="
              mt-0.5
              h-3.5
              w-3.5
              shrink-0
              text-emerald-600
              dark:text-emerald-400
            "
          />

          <p
            className="
              text-[10px]
              leading-4
              text-slate-500
              dark:text-slate-400
            "
          >
            Ces repères peuvent être
            utilisés par OpenCoach pour
            préparer les recommandations
            des sorties longues et des
            compétitions.
          </p>
        </div>
      )}
    </AthleteSection>
  )
}


/* =====================================================
   SHARED UI
   ===================================================== */


function NutritionMetric({
  label,
  value,
  unit,
  description,
}: {
  label: string
  value: string
  unit: string
  description: string
}) {
  return (
    <div
      className="
        rounded-[10px]
        bg-slate-50
        px-3
        py-3
        text-center
        dark:bg-white/[0.025]
      "
    >
      <div>
        <span
          className="
            text-[16px]
            font-bold
            tabular-nums
            text-slate-900
            dark:text-slate-100
          "
        >
          {value}
        </span>

        {value !== '—' && (
          <span
            className="
              ml-1
              text-[8.5px]
              text-slate-400
            "
          >
            {unit}
          </span>
        )}
      </div>

      <p
        className="
          mt-1
          text-[9px]
          font-semibold
          text-slate-600
          dark:text-slate-400
        "
      >
        {label}
      </p>

      <p
        className="
          mt-0.5
          text-[8px]
          text-slate-300
          dark:text-slate-600
        "
      >
        {description}
      </p>
    </div>
  )
}
