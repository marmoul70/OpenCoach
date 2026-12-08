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
        border-[var(--oc-border)]
        p-2.5
       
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
          bg-[var(--oc-accent-soft)]
          text-[13px]
          font-semibold
          text-[var(--oc-accent)]
          hover:bg-[var(--oc-accent-soft)]
         
         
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
        border-[var(--oc-border)]
        px-3
        py-4
        text-center
        text-[13px]
        text-[var(--oc-muted-soft)]
       
       
      "
    >
      Aucun équipement
    </div>
  )
}
