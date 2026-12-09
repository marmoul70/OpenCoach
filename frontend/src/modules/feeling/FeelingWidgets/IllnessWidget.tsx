import {
  Bed,
} from 'lucide-react'

import { ToggleSwitch } from './ToggleSwitch'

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


export function IllnessWidget({
  value,
  onSave,
}: {
  value: boolean
  onSave: (
    value: boolean,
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


  async function change() {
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
      )

      toast({
        type:
          nextValue
            ? 'warning'
            : 'success',

        title:
          nextValue
            ? 'État malade activé'
            : 'État malade retiré',

        message:
          nextValue
            ? (
                'OpenCoach prend en compte '
                + 'votre état de santé.'
              )
            : (
                'Vous n’êtes plus signalé '
                + 'comme malade aujourd’hui.'
              ),
      })
    } catch (reason) {
      setCurrent(
        previous,
      )

      toast({
        type: 'error',
        title: 'État de santé',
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
    <button
      type="button"
      disabled={saving}
      aria-pressed={current}
      onClick={() => {
        void change()
      }}
      className={[
        (
          'group w-full '
          + 'rounded-[20px] '
          + 'border p-5 '
          + 'text-left '
          + 'transition '
          + 'disabled:cursor-wait'
        ),
        current
          ? (
              'border-amber-400/30 '
              + 'bg-amber-400/[0.07] '
              + 'shadow-[inset_0_0_0_1px_rgba(251,191,36,0.03)] '
              + 'dark:bg-amber-400/[0.055]'
            )
          : (
              'border-[var(--oc-border)] '
              + 'bg-[var(--oc-surface)] '
              + 'hover:border-[var(--oc-border-strong)] '
              + 'hover:bg-[var(--oc-surface-hover)] '
              + ' '
              + ' '
              + ' '
              + ''
            ),
      ].join(' ')}
    >
      <div
        className="
          flex
          items-center
          gap-3
        "
      >
        <div
          className={[
            (
              'flex h-10 w-10 '
              + 'shrink-0 '
              + 'items-center '
              + 'justify-center '
              + 'rounded-[12px]'
            ),
            current
              ? (
                  'bg-amber-400/[0.12] '
                  + 'text-amber-600 '
                  + 'dark:text-amber-400'
                )
              : (
                  'bg-[var(--oc-surface-muted)] '
                  + 'text-[var(--oc-muted)] '
                  + ' '
                  + ''
                ),
          ].join(' ')}
        >
          <Bed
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
                text-[15px]
                font-bold
                text-[var(--oc-text)]
               
              "
            >
              Je suis malade
            </h2>

            {saving && (
              <span
                className="
                  h-3.5
                  w-3.5
                  animate-spin
                  rounded-full
                  border-2
                  border-amber-500/20
                  border-t-amber-500
                "
              />
            )}
          </div>

          <p
            className="
              mt-1
              text-[13px]
              leading-4
              text-[var(--oc-muted)]
             
            "
          >
            {current
              ? (
                  'Ton état de santé est pris '
                  + 'en compte par OpenCoach.'
                )
              : (
                  'Aucun symptôme signalé aujourd’hui.'
                )}
          </p>
        </div>


        <ToggleSwitch on={current} tone="warning" />
      </div>
    </button>
  )
}
