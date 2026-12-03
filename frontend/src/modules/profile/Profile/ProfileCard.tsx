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
            border-black/[0.055]
            pt-3
            dark:border-white/[0.06]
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
              text-[10.5px]
              font-semibold
              text-slate-400
              transition
              hover:bg-slate-50
              hover:text-slate-700
              dark:hover:bg-white/[0.04]
              dark:hover:text-slate-200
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
