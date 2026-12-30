/**
 * Renommer une sortie : un crayon à côté du nom ouvre un panneau. Le nom choisi
 * est gardé, même quand la montre renvoie la sortie à la synchro suivante.
 */

import { Pencil } from 'lucide-react'
import { useState } from 'react'

import { updateActivityName } from '../../../core/activities/api'
import { PanelForm } from '../../profile/PanelForm'
import { INPUT } from '../../races/formStyles'

export function RenameActivity({ activityId, name, onRenamed }: {
  activityId: string
  name: string
  onRenamed: (name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(name)

  return (
    <>
      <button
        type="button"
        aria-label="Renommer la sortie"
        title="Renommer"
        className="oc-tap ml-2 inline-flex h-8 w-8 shrink-0 translate-y-[-3px] items-center justify-center rounded-full bg-white/10 align-middle text-[var(--oc-night-text-2)] ring-1 ring-white/10 transition hover:bg-white/20"
        onClick={() => { setValue(name); setOpen(true) }}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <PanelForm
          eyebrow="Sortie"
          title="Renommer la sortie"
          saved="Sortie renommée"
          hint="Ce nom remplace celui de la montre, ici et dans la recherche. La prochaine synchro ne le changera pas."
          onClose={() => setOpen(false)}
          onSave={async () => {
            const result = await updateActivityName(activityId, value)
            onRenamed(result.name)
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-[var(--oc-text-secondary)]">Nom</span>
            <input
              className={INPUT}
              value={value}
              maxLength={120}
              required
              autoFocus
              onChange={event => setValue(event.target.value)}
            />
          </label>
        </PanelForm>
      )}
    </>
  )
}
