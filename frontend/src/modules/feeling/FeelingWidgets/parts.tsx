import {
  Star,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  type DailyCheckInState,
} from '../../../core/checkin'

import {
  useToast,
} from '../../../components/ui/ToastProvider'

import {
  type FeelingSessionAction,
} from '../DailyDecisionModal'

import {
  getErrorMessage,
} from './utils'

import {
  FeelingCard,
} from './FeelingCard'

import {
  RatingButtons,
} from './RatingButtons'


export function EnergyWidget({
  value,
  onSave,
}: {
  value: number
  onSave: (
    value: number,
  ) => Promise<void>
}) {
  const {
    toast,
  } = useToast()

  const [
    current,
    setCurrent,
  ] = useState(
    value,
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
  }, [
    value,
  ])


  async function change(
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
      await onSave(
        nextValue,
      )

      toast({
        type: 'success',
        title: 'Énergie enregistrée',
        message:
          `Niveau d’énergie : ${nextValue}/5.`,
      })
    } catch (reason) {
      setCurrent(
        previous,
      )

      toast({
        type: 'error',
        title: 'Énergie',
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
      icon={Star}
      title="Énergie"
      description="Votre niveau de fraîcheur aujourd’hui."
      saving={saving}
    >
      <RatingButtons
        value={current}
        disabled={saving}
        variant="energy"
        onChange={(nextValue) => {
          void change(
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
        1 = épuisé · 5 = très frais
      </p>
    </FeelingCard>
  )
}


export function CoachActionCard({
  state,
  forcePainAdaptation = false,
  onOpen,
}: {
  state: DailyCheckInState
  forcePainAdaptation?: boolean
  onOpen: (action: FeelingSessionAction) => void
}) {
  const adaptation = state.adaptation

  if (
    (!adaptation || !adaptation.awaiting_athlete_decision)
    && !forcePainAdaptation
  ) {
    return null
  }

  return (
    <section className="relative overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-[var(--oc-text)]">
      <div className="relative">
        <span className="inline-flex rounded-full bg-[var(--oc-accent-soft)] px-2 py-0.5 text-[13px] font-bold text-[var(--oc-accent)]">
          Action requise
        </span>

        <h2 className="mt-3 text-[15px] font-semibold tracking-[-0.02em] text-[var(--oc-text)]">
          Que veux-tu faire avec l’entraînement du jour ?
        </h2>

        <p className="mt-1.5 max-w-2xl text-[13px] leading-5 text-[var(--oc-muted)]">
          {forcePainAdaptation
            ? (
                'Une douleur évaluée à '
                + `${state.checkin.pain_wellness_rating}/5 `
                + 'peut justifier une modification de la séance du jour.'
              )
            : adaptation?.reason}
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <button type="button" onClick={() => onOpen('reduce')} className="h-10 rounded-[9px] border border-[var(--oc-accent)]/30 bg-[var(--oc-accent-soft)] px-3 text-[13px] font-semibold text-[var(--oc-accent)]">
            Réduire
          </button>
          <button type="button" onClick={() => onOpen('move')} className="h-10 rounded-[9px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] px-3 text-[13px] font-semibold text-[var(--oc-text)]">
            Déplacer
          </button>
          <button type="button" onClick={() => onOpen('cancel')} className="h-10 rounded-[9px] border border-[var(--oc-danger)]/25 bg-[var(--oc-danger-soft)] px-3 text-[13px] font-semibold text-[var(--oc-danger)]">
            Annuler
          </button>
        </div>
      </div>
    </section>
  )
}
