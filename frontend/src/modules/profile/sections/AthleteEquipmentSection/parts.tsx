import {
  Plus,
} from 'lucide-react'

import type {
  ReactNode,
} from 'react'


export function AddGearCard({
  fields,
  onAdd,
}: {
  fields: ReactNode
  onAdd: () => void
}) {
  return (
    <div
      className="
        rounded-[10px]
        border
        border-dashed
        border-black/[0.08]
        p-2.5
        dark:border-white/[0.07]
      "
    >
      <div
        className="
          grid
          gap-1.5
        "
      >
        {fields}
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="
          mt-2
          flex
          h-8
          w-full
          items-center
          justify-center
          gap-1
          rounded-[8px]
          bg-emerald-50
          text-[9.5px]
          font-semibold
          text-emerald-700
          hover:bg-emerald-100
          dark:bg-emerald-500/[0.07]
          dark:text-emerald-400
        "
      >
        <Plus
          className="
            h-3
            w-3
          "
        />
        Ajouter
      </button>
    </div>
  )
}


export function EmptyEquipment() {
  return (
    <div
      className="
        rounded-[9px]
        border
        border-dashed
        border-black/[0.06]
        px-3
        py-4
        text-center
        text-[9.5px]
        text-slate-300
        dark:border-white/[0.05]
        dark:text-slate-600
      "
    >
      Aucun équipement
    </div>
  )
}
