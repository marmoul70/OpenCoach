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
          text-[13px]
          text-[var(--oc-muted)]
         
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
            border-[var(--oc-border)]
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
                  text-[13px]
                  font-medium
                  text-[var(--oc-muted)]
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
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                  pr-9
                  text-[13px]
                  font-medium
                  text-[var(--oc-text-secondary)]
                  outline-none
                  transition
                  hover:border-[var(--oc-border-strong)]
                  hover:bg-[var(--oc-surface)]
                  focus:border-[var(--oc-accent)]/30
                  focus:ring-2
                  focus:ring-[var(--oc-accent)]/20
                 
                 
                 
                 
                 
                 
                 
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
                    text-[var(--oc-muted)]
                   
                  "
                  strokeWidth={1.8}
                />
              </div>
            </label>

            <label className="block">
              <span
                className="
                  mb-1
                  text-[13px]
                  font-medium
                  text-[var(--oc-muted)]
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
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                  pr-9
                  text-[13px]
                  font-medium
                  text-[var(--oc-text-secondary)]
                  outline-none
                  transition
                  hover:border-[var(--oc-border-strong)]
                  hover:bg-[var(--oc-surface)]
                  focus:border-[var(--oc-accent)]/30
                  focus:ring-2
                  focus:ring-[var(--oc-accent)]/20
                 
                 
                 
                 
                 
                 
                 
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
                    text-[var(--oc-muted)]
                   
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
              border-[var(--oc-accent)]/30
              bg-[var(--oc-accent-soft)]
              px-3.5
              text-[13px]
              font-semibold
              text-[var(--oc-accent)]
              outline-none
              transition
              hover:border-[var(--oc-accent)]/30
              hover:bg-[var(--oc-accent-soft)]
              active:scale-[0.98]
              disabled:cursor-not-allowed
              disabled:opacity-50
             
             
             
             
             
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
                  border-[var(--oc-accent)]/30
                  border-t-[var(--oc-accent)]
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
