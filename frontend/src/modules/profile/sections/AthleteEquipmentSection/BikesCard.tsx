import {
  Bike,
} from 'lucide-react'

import {
  MiniInput,
} from '../shared'

import {
  AddGearCard,
  EmptyEquipment,
} from './parts'

import {
  BikeRow,
} from './BikeRow'

import type {
  EquipmentEditorState,
} from './useEquipmentEditor'


/** Carte « Vélos » : liste, entretien, préféré et formulaire d’ajout. */
export function BikesCard({
  editor,
}: {
  editor: EquipmentEditorState
}) {
  const {
    editing,
    bikes,
    bikeBrand,
    setBikeBrand,
    bikeModel,
    setBikeModel,
    bikeCategory,
    setBikeCategory,
    bikeDistance,
    setBikeDistance,
    bikeMaintenanceDistance,
    setBikeMaintenanceDistance,
    addBike,
  } = editor

  return (
    <div
      className="
        overflow-hidden
        rounded-[14px]
        border
        border-sky-200/70
        bg-sky-50/40
        dark:border-sky-400/10
        dark:bg-sky-400/[0.025]
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
          border-b
          border-sky-100
          bg-sky-100/55
          px-3
          py-2
          dark:border-sky-400/10
          dark:bg-sky-400/[0.055]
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
              text-sky-600
              shadow-sm
             
              dark:text-sky-300
            "
          >
            <Bike
              className="h-3.5 w-3.5"
            />
          </div>

          <div>
            <div
              className="
                text-[13px]
                font-bold
                                                text-sky-800
                dark:text-sky-300
              "
            >
              Vélos
            </div>

            <div
              className="
                text-[8.5px]
                text-sky-600/70
                dark:text-sky-300/50
              "
            >
              Route, gravel & VTT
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
            text-sky-700
            shadow-sm
           
            dark:text-sky-300
          "
        >
          {bikes.length}
        </span>
      </div>

      <div className="space-y-2 p-2">
        {bikes.length === 0 ? (
          <EmptyEquipment />
        ) : (
          bikes.map(
            bike => (
              <BikeRow
                key={bike.id}
                bike={bike}
                editor={editor}
              />
            ),
          )
        )}

        {editing && (
          <AddGearCard
            fields={
              <>
                <MiniInput
                  placeholder="Marque"
                  value={bikeBrand}
                  onChange={setBikeBrand}
                />

                <MiniInput
                  placeholder="Modèle"
                  value={bikeModel}
                  onChange={setBikeModel}
                />

                <label>
                  <span
                    className="
                      mb-1
                      block
                      text-[8.5px]
                      font-semibold
                                                                  text-[var(--oc-muted)]
                    "
                  >
                    Catégorie
                  </span>

                  <select
                    value={bikeCategory}
                    onChange={
                      event =>
                        setBikeCategory(
                          event.target.value as
                            | 'road'
                            | 'gravel'
                            | 'mtb'
                            | 'indoor',
                        )
                    }
                    className="
                      h-8
                      w-full
                      rounded-[8px]
                      border
                      border-[var(--oc-border)]
                      bg-[var(--oc-surface)]
                      px-2
                      text-[13px]
                      text-[var(--oc-text-secondary)]
                      outline-none
                     
                     
                     
                    "
                  >
                    <option value="road">
                      Route
                    </option>

                    <option value="gravel">
                      Gravel
                    </option>

                    <option value="mtb">
                      VTT
                    </option>

                    <option value="indoor">
                      Home trainer
                    </option>
                  </select>
                </label>

                <MiniInput
                  placeholder="Km actuels"
                  value={bikeDistance}
                  onChange={setBikeDistance}
                  type="number"
                />

                <MiniInput
                  placeholder="Entretien à (km)"
                  value={
                    bikeMaintenanceDistance
                  }
                  onChange={
                    setBikeMaintenanceDistance
                  }
                  type="number"
                />
              </>
            }
            onAdd={addBike}
          />
        )}
      </div>
    </div>
  )
}
