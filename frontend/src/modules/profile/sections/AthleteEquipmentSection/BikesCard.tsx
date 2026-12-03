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
              bg-white
              text-sky-600
              shadow-sm
              dark:bg-white/[0.06]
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
                text-[9.5px]
                font-bold
                uppercase
                tracking-[0.08em]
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
            bg-white
            px-1.5
            text-[9px]
            font-bold
            text-sky-700
            shadow-sm
            dark:bg-white/[0.07]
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
                      uppercase
                      tracking-[0.06em]
                      text-slate-400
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
                      border-black/[0.07]
                      bg-white
                      px-2
                      text-[10px]
                      text-slate-700
                      outline-none
                      dark:border-white/[0.07]
                      dark:bg-white/[0.035]
                      dark:text-slate-300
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
