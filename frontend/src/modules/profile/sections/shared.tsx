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
  watermark,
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
  /** Filigrane quand la section est la carte principale d'une page. */
  watermark?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      className={`${watermark ? 'oc-watermarked' : ''}
        rounded-[14px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-3.5
        shadow-[0_1px_2px_rgba(15,23,42,0.025)]
       
       
        sm:p-4
      `}
    >
      {watermark}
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
              bg-[var(--oc-accent-soft)]
              text-[var(--oc-accent)]
             
             
            "
          >
            {icon}
          </div>

          <div>
            <h2
              className="
                text-[13px]
                font-semibold
                text-[var(--oc-text)]
               
              "
            >
              {title}
            </h2>

            <p
              className="
                mt-0.5
                text-[13px]
                text-[var(--oc-muted)]
               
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
              border-[var(--oc-border)]
              px-2.5
              text-[13px]
              font-semibold
              text-[var(--oc-muted)]
              transition
              hover:bg-[var(--oc-surface-hover)]
              hover:text-[var(--oc-text)]
             
             
             
             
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
            bg-[var(--oc-accent-soft)]
            px-2.5
            py-2
            text-[13px]
            font-semibold
            text-[var(--oc-accent)]
           
           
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
            border-[var(--oc-border)]
            pt-3
           
          "
        >
          <button
            type="button"
            onClick={onCancel}
            className="
              h-8
              rounded-[8px]
              px-3
              text-[13px]
              font-semibold
              text-[var(--oc-muted)]
              hover:bg-[var(--oc-surface-hover)]
              hover:text-[var(--oc-text-secondary)]
             
             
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
              bg-[var(--oc-accent)]
              px-3
              text-[13px]
              font-semibold
              text-white
              transition
              hover:bg-[var(--oc-accent-hover)]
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
        bg-[var(--oc-surface-muted)]
        p-3
       
      "
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-[var(--oc-muted)]
        "
      >
        {icon}

        <span
          className="
            text-[13px]
            font-semibold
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
            text-[var(--oc-text)]
           
          "
        >
          {value}
        </span>

        {unit && (
          <span
            className="
              text-[13px]
              text-[var(--oc-muted)]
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
        text-[13px]
        font-bold
                        text-[var(--oc-muted)]
       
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
        border-[var(--oc-border)]
        px-2.5
        py-2
       
      "
    >
      <span
        className="
          text-[13px]
          text-[var(--oc-muted)]
        "
      >
        {label}
      </span>

      <span
        className="
          text-[13px]
          font-semibold
          text-[var(--oc-text-secondary)]
         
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
          + 'text-[13px] '
          + 'font-semibold transition'
        ),
        active
          ? (
              'border-[var(--oc-accent)]/30 '
              + 'bg-[var(--oc-accent-soft)] '
              + 'text-[var(--oc-accent)] '
              + ' '
              + ''
            )
          : (
              'border-[var(--oc-border)] '
              + 'bg-[var(--oc-surface-muted)] '
              + 'text-[var(--oc-muted)] '
              + ' '
              + ''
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
          text-[13px]
          font-semibold
                              text-[var(--oc-muted)]
         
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
          border-[var(--oc-border)]
          bg-[var(--oc-surface-muted)]
          focus-within:border-[var(--oc-accent)]/30
          focus-within:ring-2
          focus-within:ring-[var(--oc-accent)]/20
         
         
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
            text-[13px]
            font-medium
            text-[var(--oc-text)]
            outline-none
           
          "
        />

        {unit && (
          <span
            className="
              pr-3
              text-[13px]
              text-[var(--oc-muted)]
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
        border-[var(--oc-border)]
        bg-[var(--oc-surface-muted)]
        px-2
        text-[13px]
        text-[var(--oc-text-secondary)]
        outline-none
        placeholder:text-[var(--oc-muted-soft)]
        focus:border-[var(--oc-accent)]/30
       
       
       
        dark:placeholder:text-[var(--oc-text-secondary)]
      "
    />
  )
}


