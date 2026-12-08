import {
  Pencil,
  Undo2,
} from 'lucide-react'

import {
  type ReactNode,
} from 'react'


export function ProfileCard({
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
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-3.5
        shadow-[0_1px_2px_rgba(15,23,42,0.025)]
       
       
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
              bg-[var(--oc-accent-soft)]
              text-[var(--oc-accent)]
             
             
            "
          >
            {icon}
          </div>

          <div>
            <h2
              className="
                text-[12.5px]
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
            rounded-[8px]
            bg-[var(--oc-accent-soft)]
            px-2.5
            py-2
            text-[13px]
            font-semibold
            text-[var(--oc-accent)]
           
           
          "
        >
          Modifications enregistrées
        </div>
      )}


      {editing && (
        <div
          className="
            mt-4
            flex
            items-center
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
              flex
              h-8
              items-center
              gap-1.5
              rounded-[8px]
              px-2.5
              text-[13px]
              font-semibold
              text-[var(--oc-muted)]
              transition
              hover:bg-[var(--oc-surface-hover)]
              hover:text-[var(--oc-text-secondary)]
             
             
            "
          >
            <Undo2
              className="
                h-3
                w-3
              "
            />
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
