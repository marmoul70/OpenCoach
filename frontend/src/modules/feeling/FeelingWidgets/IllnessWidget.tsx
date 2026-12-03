import {
  Bed,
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
          + 'rounded-[13px] '
          + 'border p-4 '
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
              'border-black/[0.065] '
              + 'bg-white '
              + 'hover:border-black/[0.11] '
              + 'hover:bg-slate-50/70 '
              + 'dark:border-white/[0.065] '
              + 'dark:bg-[#151b1f] '
              + 'dark:hover:border-white/[0.11] '
              + 'dark:hover:bg-white/[0.025]'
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
              'flex h-9 w-9 '
              + 'shrink-0 '
              + 'items-center '
              + 'justify-center '
              + 'rounded-[9px]'
            ),
            current
              ? (
                  'bg-amber-400/[0.12] '
                  + 'text-amber-600 '
                  + 'dark:text-amber-400'
                )
              : (
                  'bg-slate-100 '
                  + 'text-slate-400 '
                  + 'dark:bg-white/[0.04] '
                  + 'dark:text-slate-500'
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
                text-[13px]
                font-semibold
                text-slate-800
                dark:text-slate-200
              "
            >
              Santé
            </h2>

            {current && (
              <span
                className="
                  inline-flex
                  rounded-full
                  bg-amber-400/[0.10]
                  px-2
                  py-0.5
                  text-[8px]
                  font-bold
                  uppercase
                  tracking-[0.06em]
                  text-amber-700
                  dark:text-amber-400
                "
              >
                Malade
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
                  border-amber-500/20
                  border-t-amber-500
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
                  'Ton état de santé est pris '
                  + 'en compte par OpenCoach.'
                )
              : (
                  'Aucun symptôme signalé aujourd’hui.'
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
                  'border-amber-500/35 '
                  + 'bg-amber-500 '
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
      </div>
    </button>
  )
}
