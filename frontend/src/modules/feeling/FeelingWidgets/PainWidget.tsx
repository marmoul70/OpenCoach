import {
  ChevronDown,
  Heart,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  type BodySide,
  type PainArea,
  type PainLocation,
} from '../../../core/checkin'

import {
  useToast,
} from '../../../components/ui/ToastProvider'

import {
  PAIN_AREAS,
  BODY_SIDES,
  getErrorMessage,
} from './utils'

import {
  FeelingCard,
} from './FeelingCard'

import {
  RatingButtons,
} from './RatingButtons'


export function PainWidget({
  value,
  locations,
  onSave,
}: {
  value: number
  locations: PainLocation[]
  onSave: (
    value: number,
    locations: PainLocation[],
  ) => Promise<void>
}) {
  const {
    toast,
  } = useToast()

  const initialLocation =
    locations[0]

  const [
    current,
    setCurrent,
  ] = useState(
    value,
  )

  const [
    area,
    setArea,
  ] = useState<PainArea>(
    initialLocation?.area
    ?? 'other',
  )

  const [
    side,
    setSide,
  ] = useState<BodySide>(
    initialLocation?.side
    ?? 'not_applicable',
  )

  const [
    saving,
    setSaving,
  ] = useState(
    false,
  )


  useEffect(() => {
    setCurrent(
      value,
    )

    const location =
      locations[0]

    if (location) {
      setArea(
        location.area,
      )

      setSide(
        location.side,
      )
    }
  }, [
    value,
    locations,
  ])


  async function selectRating(
    nextValue: number,
  ) {
    const previous =
      current

    setCurrent(
      nextValue,
    )

    setSaving(
      true,
    )

    try {
      /*
       * Même fonctionnement qu'Énergie :
       *
       * la note est envoyée immédiatement
       * au backend afin que le moteur Coach
       * puisse recalculer l'adaptation.
       *
       * Pour une gêne < 5, la localisation
       * sera ajoutée dans un second temps
       * via validatePain().
       */
      await onSave(
        nextValue,
        nextValue >= 5
          ? []
          : locations,
      )

      toast({
        type: 'success',
        title: 'Douleur enregistrée',
        message:
          nextValue >= 5
            ? 'Aucune douleur signalée.'
            : (
                `Niveau de confort : `
                + `${nextValue}/5. `
                + 'Précisez maintenant la zone.'
              ),
      })
    } catch (reason) {
      setCurrent(
        previous,
      )

      toast({
        type: 'error',
        title: 'Douleur',
        message:
          getErrorMessage(
            reason,
          ),
      })
    } finally {
      setSaving(
        false,
      )
    }
  }


  async function validatePain() {
    if (current >= 5) {
      return
    }

    if (
      !area
      || !side
    ) {
      toast({
        type: 'warning',
        title: 'Douleur',
        message:
          'Sélectionnez une zone et un côté.',
      })

      return
    }

    setSaving(
      true,
    )

    try {
      await onSave(
        current,
        [
          {
            area,
            side,
          },
        ],
      )

      toast({
        type: 'success',
        title: 'Douleur enregistrée',
        message:
          'La gêne a été prise en compte par OpenCoach.',
      })
    } catch (reason) {
      toast({
        type: 'error',
        title: 'Douleur',
        message:
          getErrorMessage(
            reason,
          ),
      })
    } finally {
      setSaving(
        false,
      )
    }
  }


  return (
    <FeelingCard
      icon={Heart}
      title="Douleur"
      description="Votre confort physique aujourd’hui."
      saving={saving}
    >
      <RatingButtons
        value={current}
        disabled={saving}
        variant="pain"
        onChange={(nextValue) => {
          void selectRating(
            nextValue,
          )
        }}
      />

      <p
        className="
          mt-3
          text-[10px]
          text-slate-400
          dark:text-slate-500
        "
      >
        1 = douleur importante · 5 = aucune douleur
      </p>

      {current < 5 && (
        <div
          className="
            mt-4
            space-y-3
            border-t
            border-black/[0.065] dark:border-white/[0.065]
            pt-4
          "
        >
          <div
            className="
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <label className="block">
              <span
                className="
                  mb-1
                  text-xs
                  font-medium
                  text-slate-500 dark:text-slate-400
                "
              >
                Zone
              </span>

              <div className="relative">
                <select
                  className="
                  h-10
                  w-full
                  appearance-none
                  rounded-[9px]
                  border
                  border-black/[0.07]
                  bg-slate-50
                  px-3
                  pr-9
                  text-[11px]
                  font-medium
                  text-slate-700
                  outline-none
                  transition
                  hover:border-black/[0.11]
                  hover:bg-white
                  focus:border-emerald-500/35
                  focus:ring-2
                  focus:ring-emerald-500/[0.08]
                  dark:border-white/[0.07]
                  dark:bg-[#1a2024]
                  dark:text-slate-200
                  dark:hover:border-white/[0.12]
                  dark:hover:bg-[#1d2428]
                  dark:focus:border-emerald-400/30
                  dark:focus:ring-emerald-400/[0.08]
                "
                value={area}
                disabled={saving}
                onChange={(event) => {
                  setArea(
                    event.target.value as PainArea,
                  )
                }}
              >
                {PAIN_AREAS.map(
                  (item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  ),
                )}
                </select>

                <ChevronDown
                  className="
                    pointer-events-none
                    absolute
                    right-3
                    top-1/2
                    h-3.5
                    w-3.5
                    -translate-y-1/2
                    text-slate-400
                    dark:text-slate-500
                  "
                  strokeWidth={1.8}
                />
              </div>
            </label>

            <label className="block">
              <span
                className="
                  mb-1
                  text-xs
                  font-medium
                  text-slate-500 dark:text-slate-400
                "
              >
                Côté
              </span>

              <div className="relative">
                <select
                  className="
                  h-10
                  w-full
                  appearance-none
                  rounded-[9px]
                  border
                  border-black/[0.07]
                  bg-slate-50
                  px-3
                  pr-9
                  text-[11px]
                  font-medium
                  text-slate-700
                  outline-none
                  transition
                  hover:border-black/[0.11]
                  hover:bg-white
                  focus:border-emerald-500/35
                  focus:ring-2
                  focus:ring-emerald-500/[0.08]
                  dark:border-white/[0.07]
                  dark:bg-[#1a2024]
                  dark:text-slate-200
                  dark:hover:border-white/[0.12]
                  dark:hover:bg-[#1d2428]
                  dark:focus:border-emerald-400/30
                  dark:focus:ring-emerald-400/[0.08]
                "
                value={side}
                disabled={saving}
                onChange={(event) => {
                  setSide(
                    event.target.value as BodySide,
                  )
                }}
              >
                {BODY_SIDES.map(
                  (item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  ),
                )}
                </select>

                <ChevronDown
                  className="
                    pointer-events-none
                    absolute
                    right-3
                    top-1/2
                    h-3.5
                    w-3.5
                    -translate-y-1/2
                    text-slate-400
                    dark:text-slate-500
                  "
                  strokeWidth={1.8}
                />
              </div>
            </label>
          </div>

          <button
            type="button"
            className="
              inline-flex
              h-9
              items-center
              justify-center
              gap-2
              rounded-[9px]
              border
              border-emerald-500/15
              bg-emerald-500/[0.09]
              px-3.5
              text-[11px]
              font-semibold
              text-emerald-700
              outline-none
              transition
              hover:border-emerald-500/25
              hover:bg-emerald-500/[0.14]
              active:scale-[0.98]
              disabled:cursor-not-allowed
              disabled:opacity-50
              dark:border-emerald-400/15
              dark:bg-emerald-400/[0.08]
              dark:text-emerald-300
              dark:hover:border-emerald-400/25
              dark:hover:bg-emerald-400/[0.13]
            "
            disabled={saving}
            onClick={() => {
              void validatePain()
            }}
          >
            {saving && (
              <span
                className="
                  h-3.5
                  w-3.5
                  animate-spin
                  rounded-full
                  border-2
                  border-emerald-500/20
                  border-t-emerald-500
                "
              />
            )}

            Valider la douleur
          </button>
        </div>
      )}
    </FeelingCard>
  )
}
