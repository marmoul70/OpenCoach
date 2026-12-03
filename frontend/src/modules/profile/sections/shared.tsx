import {
  Check,
  Pencil,
} from 'lucide-react'

import {
  type ReactNode,
} from 'react'


export function AthleteSection({
  title,
  description,
  icon,
  editing,
  saved,
  onEdit,
  onCancel,
  onSave,
  children,
}: {
  title: string
  description: string
  icon: ReactNode
  editing: boolean
  saved: boolean
  onEdit: () => void
  onCancel: () => void
  onSave: () => void | Promise<void>
  children: ReactNode
}) {
  return (
    <section
      className="
        rounded-[14px]
        border
        border-black/[0.07]
        bg-white
        p-3.5
        shadow-[0_1px_2px_rgba(15,23,42,0.025)]
        dark:border-white/[0.075]
        dark:bg-[#151b1f]
        sm:p-4
      "
    >
      <div
        className="
          flex
          items-start
          justify-between
          gap-3
        "
      >
        <div
          className="
            flex
            items-center
            gap-2
          "
        >
          <div
            className="
              flex
              h-8
              w-8
              shrink-0
              items-center
              justify-center
              rounded-[9px]
              bg-emerald-50
              text-emerald-600
              dark:bg-emerald-500/[0.08]
              dark:text-emerald-400
            "
          >
            {icon}
          </div>

          <div>
            <h2
              className="
                text-[12.5px]
                font-semibold
                text-slate-900
                dark:text-slate-100
              "
            >
              {title}
            </h2>

            <p
              className="
                mt-0.5
                text-[9.5px]
                text-slate-400
                dark:text-slate-500
              "
            >
              {description}
            </p>
          </div>
        </div>


        {!editing && (
          <button
            type="button"
            onClick={onEdit}
            className="
              flex
              h-8
              items-center
              gap-1.5
              rounded-[8px]
              border
              border-black/[0.06]
              px-2.5
              text-[10px]
              font-semibold
              text-slate-500
              transition
              hover:bg-slate-50
              hover:text-slate-900
              dark:border-white/[0.065]
              dark:text-slate-400
              dark:hover:bg-white/[0.04]
              dark:hover:text-white
            "
          >
            <Pencil
              className="
                h-3
                w-3
              "
            />
            Modifier
          </button>
        )}
      </div>


      <div className="mt-4">
        {children}
      </div>


      {saved && (
        <div
          className="
            mt-3
            flex
            items-center
            gap-1.5
            rounded-[8px]
            bg-emerald-50
            px-2.5
            py-2
            text-[10px]
            font-semibold
            text-emerald-700
            dark:bg-emerald-500/[0.07]
            dark:text-emerald-400
          "
        >
          <Check
            className="
              h-3
              w-3
            "
          />
          Modifications enregistrées
        </div>
      )}


      {editing && (
        <div
          className="
            mt-4
            flex
            justify-end
            gap-2
            border-t
            border-black/[0.055]
            pt-3
            dark:border-white/[0.06]
          "
        >
          <button
            type="button"
            onClick={onCancel}
            className="
              h-8
              rounded-[8px]
              px-3
              text-[10.5px]
              font-semibold
              text-slate-400
              hover:bg-slate-50
              hover:text-slate-700
              dark:hover:bg-white/[0.04]
              dark:hover:text-slate-200
            "
          >
            Annuler
          </button>

          <button
            type="button"
            onClick={() =>
              void onSave()
            }
            className="
              h-8
              rounded-[8px]
              bg-emerald-600
              px-3
              text-[10.5px]
              font-semibold
              text-white
              transition
              hover:bg-emerald-700
            "
          >
            Enregistrer
          </button>
        </div>
      )}
    </section>
  )
}


export function MetricTile({
  icon,
  label,
  value,
  unit,
}: {
  icon: ReactNode
  label: string
  value: string
  unit?: string
}) {
  return (
    <div
      className="
        rounded-[10px]
        bg-slate-50
        p-3
        dark:bg-white/[0.025]
      "
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-slate-400
        "
      >
        {icon}

        <span
          className="
            text-[8.5px]
            font-semibold
            uppercase
            tracking-[0.07em]
          "
        >
          {label}
        </span>
      </div>

      <div
        className="
          mt-2
          flex
          items-baseline
          gap-1
        "
      >
        <span
          className="
            text-[15px]
            font-bold
            tabular-nums
            text-slate-900
            dark:text-slate-100
          "
        >
          {value}
        </span>

        {unit && (
          <span
            className="
              text-[8.5px]
              text-slate-400
            "
          >
            {unit}
          </span>
        )}
      </div>
    </div>
  )
}


export function SmallHeading({
  children,
}: {
  children: ReactNode
}) {
  return (
    <p
      className="
        text-[9px]
        font-bold
        uppercase
        tracking-[0.09em]
        text-slate-400
        dark:text-slate-500
      "
    >
      {children}
    </p>
  )
}


export function InfoRow({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div
      className="
        flex
        items-center
        justify-between
        rounded-[9px]
        border
        border-black/[0.055]
        px-2.5
        py-2
        dark:border-white/[0.055]
      "
    >
      <span
        className="
          text-[9.5px]
          text-slate-400
        "
      >
        {label}
      </span>

      <span
        className="
          text-[10px]
          font-semibold
          text-slate-700
          dark:text-slate-300
        "
      >
        {value}
      </span>
    </div>
  )
}


export function ChoiceButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        (
          'h-9 rounded-[8px] border '
          + 'text-[10px] '
          + 'font-semibold transition'
        ),
        active
          ? (
              'border-emerald-500/30 '
              + 'bg-emerald-50 '
              + 'text-emerald-700 '
              + 'dark:bg-emerald-500/[0.08] '
              + 'dark:text-emerald-400'
            )
          : (
              'border-black/[0.06] '
              + 'bg-slate-50 '
              + 'text-slate-400 '
              + 'dark:border-white/[0.06] '
              + 'dark:bg-white/[0.02]'
            ),
      ].join(' ')}
    >
      {children}
    </button>
  )
}


export function ModernNumberField({
  label,
  value,
  onChange,
  unit,
}: {
  label: string
  value: string
  onChange: (
    value: string,
  ) => void
  unit?: string
}) {
  return (
    <label>
      <span
        className="
          mb-1.5
          block
          text-[9px]
          font-semibold
          uppercase
          tracking-[0.07em]
          text-slate-400
          dark:text-slate-500
        "
      >
        {label}
      </span>

      <div
        className="
          flex
          h-10
          items-center
          rounded-[9px]
          border
          border-black/[0.07]
          bg-slate-50/60
          focus-within:border-emerald-500/40
          focus-within:ring-2
          focus-within:ring-emerald-500/[0.08]
          dark:border-white/[0.07]
          dark:bg-white/[0.025]
        "
      >
        <input
          type="number"
          value={value}
          onChange={
            event =>
              onChange(
                event.target.value,
              )
          }
          className="
            min-w-0
            flex-1
            bg-transparent
            px-3
            text-[11.5px]
            font-medium
            text-slate-900
            outline-none
            dark:text-slate-100
          "
        />

        {unit && (
          <span
            className="
              pr-3
              text-[9px]
              text-slate-400
            "
          >
            {unit}
          </span>
        )}
      </div>
    </label>
  )
}


export function MiniInput({
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  value: string
  onChange: (
    value: string,
  ) => void
  placeholder: string
  type?: string
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={
        event =>
          onChange(
            event.target.value,
          )
      }
      className="
        h-8
        w-full
        rounded-[7px]
        border
        border-black/[0.06]
        bg-slate-50
        px-2
        text-[10px]
        text-slate-700
        outline-none
        placeholder:text-slate-300
        focus:border-emerald-500/35
        dark:border-white/[0.06]
        dark:bg-white/[0.025]
        dark:text-slate-300
        dark:placeholder:text-slate-600
      "
    />
  )
}


