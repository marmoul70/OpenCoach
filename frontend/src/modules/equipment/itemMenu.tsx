/** Actions d'un objet (menu « ⋯ ») : modifier, préférer, ranger, supprimer. */

import { Archive, ArchiveRestore, Pencil, Star, Trash2 } from 'lucide-react'

import type { ActionMenuGroup } from '../../components/ui/ActionMenu'
import type { InventoryRow } from './inventory'

export interface RowActions {
  edit: (row: InventoryRow) => void
  /** Toucher la ligne : la fiche d'une montre, le formulaire sinon. */
  open?: (row: InventoryRow) => void
  setStored: (row: InventoryRow, stored: boolean) => void
  togglePreferred: (row: InventoryRow) => void
  remove: (row: InventoryRow) => void
}

export function itemMenu(row: InventoryRow, actions: RowActions): ActionMenuGroup[] {
  const canPrefer = (row.type === 'shoe' || row.type === 'bike') && row.active
  return [
    {
      items: [
        { key: 'edit', label: 'Modifier', icon: <Pencil className="h-4 w-4" />, onSelect: () => actions.edit(row) },
        ...(canPrefer ? [{
          key: 'prefer',
          label: row.preferred ? 'Ne plus préférer' : 'Préférer',
          description: row.type === 'shoe'
            ? 'Choisie en premier pour les nouvelles sorties, et montrée en haut de la page.'
            : 'Choisi en premier pour les nouvelles sorties de cette catégorie.',
          icon: <Star className="h-4 w-4" />,
          onSelect: () => actions.togglePreferred(row),
        }] : []),
        row.active
          ? { key: 'store', label: 'Ranger', description: 'Plus utilisé, gardé dans l’historique.', icon: <Archive className="h-4 w-4" />, onSelect: () => actions.setStored(row, true) }
          : { key: 'restore', label: 'Remettre en service', icon: <ArchiveRestore className="h-4 w-4" />, onSelect: () => actions.setStored(row, false) },
      ],
    },
    { items: [{ key: 'delete', label: 'Supprimer', icon: <Trash2 className="h-4 w-4" />, onSelect: () => actions.remove(row) }] },
  ]
}
