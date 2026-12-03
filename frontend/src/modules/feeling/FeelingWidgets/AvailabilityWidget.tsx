import {
  Activity,
  Check,
} from 'lucide-react'

import {
  useEffect,
  useState,
} from 'react'

import {
  useToast,
} from '../../../components/ui/ToastProvider'

import {
  getErrorMessage,
} from './utils'


export function AvailabilityWidget({
  value,
  reason,
  onSave,
}: {
  value: boolean
  reason: string
  onSave: (
    value: boolean,
    reason: string,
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
    currentReason,
    setCurrentReason,
  ] = useState(
    reason,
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

    setCurrentReason(
      reason,
    )
  }, [
    value,
    reason,
  ])


  async function toggleAvailability() {
    const previous =
      current

    const nextValue =
      !current

    setCurrent(
      nextValue,
    )

    setSaving(
      true,
    )

    try {
      await onSave(
        nextValue,
        nextValue
          ? currentReason
          : '',
      )

      toast({
        type:
          nextValue
            ? 'warning'
            : 'success',

        title:
          nextValue
            ? 'Indisponibilité enregistrée'
            : 'Disponibilité restaurée',

        message:
          nextValue
            ? (
                'Vous pouvez maintenant préciser '
                + 'la raison de votre indisponibilité.'
              )
            : (
                'Vous êtes de nouveau disponible.'
              ),
      })
    } catch (reason) {
      setCurrent(
        previous,
      )

      toast({
        type: 'error',
        title: 'Disponibilité',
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


  async function validateReason() {
    if (!current) {
      return
    }

    if (
      currentReason.trim().length < 3
    ) {
      toast({
        type: 'warning',
        title: 'Motif requis',
        message:
          'Précisez brièvement la raison '
          + 'de votre indisponibilité.',
      })

      return
    }

    if (
      currentReason.length > 500
    ) {
      toast({
        type: 'warning',
        title: 'Motif trop long',
        message:
          'Le motif est limité à 500 caractères.',
      })

      return
    }

    setSaving(
      true,
    )

    try {
      await onSave(
        true,
        currentReason,
      )

      toast({
        type: 'success',
        title: 'Motif enregistré',
        message:
          'OpenCoach prendra cette information '
          + 'en compte.',
      })
    } catch (reason) {
      toast({
        type: 'error',
        title: 'Disponibilité',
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
    <section
      className={[
        (
          'rounded-[13px] '
          + 'border p-4 '
          + 'transition'
        ),
        current
          ? (
              'border-rose-400/25 '
              + 'bg-rose-400/[0.06] '
              + 'dark:bg-rose-400/[0.045]'
            )
          : (
              'border-black/[0.065] '
              + 'bg-white '
              + 'dark:border-white/[0.065] '
              + 'dark:bg-[#151b1f]'
            ),
      ].join(' ')}
    >
      <button
        type="button"
        disabled={saving}
        aria-pressed={current}
        onClick={() => {
          void toggleAvailability()
        }}
        className="
          group
          flex
          w-full
          items-center
          gap-3
          text-left
          disabled:cursor-wait
        "
      >
        <div
          className={[
            (
              'flex h-9 w-9 '
              + 'shrink-0 '
              + 'items-center '
              + 'justify-center '
              + 'rounded-[9px]'
            ),
            current
              ? (
                  'bg-rose-400/[0.11] '
                  + 'text-rose-600 '
                  + 'dark:text-rose-400'
                )
              : (
                  'bg-slate-100 '
                  + 'text-slate-400 '
                  + 'dark:bg-white/[0.04] '
                  + 'dark:text-slate-500'
                ),
          ].join(' ')}
        >
          <Activity
            className="
              h-4
              w-4
            "
          />
        </div>


        <div
          className="
            min-w-0
            flex-1
          "
        >
          <div
            className="
              flex
              flex-wrap
              items-center
              gap-2
            "
          >
            <h2
              className="
                text-[13px]
                font-semibold
                text-slate-800
                dark:text-slate-200
              "
            >
              Disponibilité
            </h2>

            {current && (
              <span
                className="
                  inline-flex
                  rounded-full
                  bg-rose-400/[0.10]
                  px-2
                  py-0.5
                  text-[8px]
                  font-bold
                  uppercase
                  tracking-[0.06em]
                  text-rose-700
                  dark:text-rose-400
                "
              >
                Indisponible
              </span>
            )}

            {saving && (
              <span
                className="
                  h-3.5
                  w-3.5
                  animate-spin
                  rounded-full
                  border-2
                  border-rose-500/20
                  border-t-rose-500
                "
              />
            )}
          </div>

          <p
            className="
              mt-1
              text-[10px]
              leading-4
              text-slate-400
              dark:text-slate-500
            "
          >
            {current
              ? (
                  'Tu as signalé que tu ne peux '
                  + 'pas t’entraîner aujourd’hui.'
                )
              : (
                  'Disponible pour suivre '
                  + 'l’entraînement prévu.'
                )}
          </p>
        </div>


        <div
          className={[
            (
              'flex h-6 w-6 '
              + 'shrink-0 '
              + 'items-center '
              + 'justify-center '
              + 'rounded-full '
              + 'border transition'
            ),
            current
              ? (
                  'border-rose-500/35 '
                  + 'bg-rose-500 '
                  + 'text-white'
                )
              : (
                  'border-black/[0.10] '
                  + 'text-transparent '
                  + 'group-hover:border-black/[0.18] '
                  + 'dark:border-white/[0.12] '
                  + 'dark:group-hover:border-white/[0.20]'
                ),
          ].join(' ')}
        >
          <Check
            className="
              h-3.5
              w-3.5
            "
            strokeWidth={3}
          />
        </div>
      </button>


      {current && (
        <div
          className="
            mt-4
            border-t
            border-rose-400/15
            pt-4
          "
        >
          <label className="block">
            <span
              className="
                mb-1.5
                block
                text-[9px]
                font-bold
                uppercase
                tracking-[0.07em]
                text-slate-400
                dark:text-slate-500
              "
            >
              Motif
            </span>

            <textarea
              value={currentReason}
              disabled={saving}
              maxLength={500}
              onChange={
                event =>
                  setCurrentReason(
                    event.target.value,
                  )
              }
              placeholder="
                Travail, déplacement, fatigue,
                contrainte personnelle…
              "
              className="
                min-h-[86px]
                w-full
                resize-y
                rounded-[9px]
                border
                border-black/[0.08]
                bg-white/70
                px-3
                py-2.5
                text-[11px]
                leading-5
                text-slate-700
                outline-none
                transition
                placeholder:text-slate-300
                focus:border-rose-400/35
                dark:border-white/[0.08]
                dark:bg-white/[0.025]
                dark:text-slate-200
              "
            />
          </label>


          <div
            className="
              mt-2
              flex
              items-center
              justify-between
              gap-3
            "
          >
            <span
              className="
                text-[9px]
                tabular-nums
                text-slate-400
                dark:text-slate-500
              "
            >
              {currentReason.length}/500
            </span>

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                void validateReason()
              }}
              className="
                inline-flex
                h-8
                items-center
                justify-center
                rounded-[8px]
                border
                border-rose-400/25
                bg-rose-400/[0.07]
                px-3
                text-[9.5px]
                font-semibold
                text-rose-700
                transition
                hover:bg-rose-400/[0.12]
                disabled:opacity-40
                dark:text-rose-400
              "
            >
              Enregistrer le motif
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
