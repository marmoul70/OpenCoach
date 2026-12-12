import { PriceTag } from '../../../budget/PriceTag'

import {
  Watch,
} from 'lucide-react'

import {
  MiniInput,
} from '../shared'

import {
  AddGearCard,
  EmptyEquipment,
} from './parts'

import {
  gearName,
} from './utils'

import type {
  EquipmentEditorState,
} from './useEquipmentEditor'


/** Carte « Montres » : liste et formulaire d’ajout. */
export function WatchesCard({
  editor,
}: {
  editor: EquipmentEditorState
}) {
  const {
    editing,
    watches,
    setWatches,
    watchBrand,
    setWatchBrand,
    watchModel,
    setWatchModel,
    addWatch,
  } = editor

  return (
    <div
      className="
        overflow-hidden
        rounded-[14px]
        border
        border-violet-200/70
        bg-violet-50/40
        dark:border-violet-400/10
        dark:bg-violet-400/[0.025]
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
          border-b
          border-violet-100
          bg-violet-100/55
          px-3
          py-2
          dark:border-violet-400/10
          dark:bg-violet-400/[0.055]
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
              h-6
              w-6
              items-center
              justify-center
              rounded-[7px]
              bg-[var(--oc-surface)]
              text-violet-600
              shadow-sm
             
              dark:text-violet-300
            "
          >
            <Watch
              className="h-3.5 w-3.5"
            />
          </div>

          <div>
            <div
              className="
                text-[13px]
                font-bold
                                                text-violet-800
                dark:text-violet-300
              "
            >
              Montres
            </div>

            <div
              className="
                text-[13px]
                text-violet-600/70
                dark:text-violet-300/50
              "
            >
              Historique appareils
            </div>
          </div>
        </div>

        <span
          className="
            flex
            h-5
            min-w-5
            items-center
            justify-center
            rounded-full
            bg-[var(--oc-surface)]
            px-1.5
            text-[13px]
            font-bold
            text-violet-700
            shadow-sm
           
            dark:text-violet-300
          "
        >
          {watches.length}
        </span>
      </div>

      <div className="space-y-2 p-2">
        {watches.length === 0 ? (
          <EmptyEquipment />
        ) : (
          watches.map(
            watch => (
              <div
                key={watch.id}
                className="
                  rounded-[11px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface)]
                  p-2.5
                  shadow-[0_1px_2px_rgba(15,23,42,0.025)]
                 
                 
                "
              >
                <div
                  className="
                    flex
                    items-center
                    gap-2.5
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
                      bg-violet-50
                      text-violet-600
                      dark:bg-violet-400/10
                      dark:text-violet-300
                    "
                  >
                    <Watch
                      className="h-4 w-4"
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
                        items-center
                        gap-1.5
                      "
                    >
                      <span
                        className="
                          truncate
                          text-[13px]
                          font-semibold
                          text-[var(--oc-text)]
                         
                        "
                      >
                        {gearName(
                          watch.brand,
                          watch.model,
                        )}
                      </span>

                      {watch.active && (
                        <span
                          className="
                            h-1.5
                            w-1.5
                            rounded-full
                            bg-[var(--oc-accent)]
                          "
                        />
                      )}
                    </div>

                    <div
                      className="
                        mt-0.5
                        text-[13px]
                        text-[var(--oc-muted)]
                       
                      "
                    >
                      {watch.active
                        ? 'Montre actuelle'
                        : 'Ancienne montre'}
                    </div>
                  </div>
                  {!editing && <PriceTag kind="watch" refId={watch.id} name={gearName(watch.brand, watch.model)} />}
                </div>

                {editing && (
                  <div
                    className="
                      mt-2
                      grid
                      grid-cols-2
                      gap-1.5
                    "
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setWatches(
                          current =>
                            current.map(
                              item =>
                                item.id
                                === watch.id
                                  ? {
                                      ...item,
                                      active:
                                        !item.active,
                                    }
                                  : item,
                            ),
                        )
                      }
                      className="
                        rounded-[7px]
                        border
                        border-[var(--oc-border)]
                        bg-[var(--oc-surface-muted)]
                        px-2
                        py-1.5
                        text-[13px]
                        font-medium
                        text-[var(--oc-text-secondary)]
                       
                       
                       
                      "
                    >
                      {watch.active
                        ? 'Archiver'
                        : 'Réactiver'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setWatches(
                          current =>
                            current.filter(
                              item =>
                                item.id
                                !== watch.id,
                            ),
                        )
                      }
                      className="
                        rounded-[7px]
                        border
                        border-red-100
                        bg-red-50/60
                        px-2
                        py-1.5
                        text-[13px]
                        font-medium
                        text-red-500
                        dark:border-red-400/10
                        dark:bg-red-400/[0.04]
                        dark:text-red-300
                      "
                    >
                      Supprimer
                    </button>
                  </div>
                )}
              </div>
            ),
          )
        )}

        {editing && (
          <AddGearCard
            fields={
              <>
                <MiniInput
                  placeholder="Marque"
                  value={watchBrand}
                  onChange={setWatchBrand}
                />

                <MiniInput
                  placeholder="Modèle"
                  value={watchModel}
                  onChange={setWatchModel}
                />
              </>
            }
            onAdd={addWatch}
          />
        )}
      </div>
    </div>
  )
}
