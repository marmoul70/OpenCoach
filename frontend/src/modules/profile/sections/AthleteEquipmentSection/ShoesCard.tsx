import {
  Route,
} from 'lucide-react'

import {
  MiniInput,
} from '../shared'

import {
  AddGearCard,
  EmptyEquipment,
} from './parts'

import {
  ShoeRow,
} from './ShoeRow'

import type {
  EquipmentEditorState,
} from './useEquipmentEditor'


/** Carte « Chaussures » : liste, usure, préférée et formulaire d’ajout. */
export function ShoesCard({
  editor,
}: {
  editor: EquipmentEditorState
}) {
  const {
    editing,
    shoes,
    shoeBrand,
    setShoeBrand,
    shoeModel,
    setShoeModel,
    shoeDistance,
    setShoeDistance,
    shoeMaxDistance,
    setShoeMaxDistance,
    shoeCategory,
    setShoeCategory,
    shoeWarningDistance,
    setShoeWarningDistance,
    addShoe,
  } = editor

  return (
    <div
      className="
        overflow-hidden
        rounded-[14px]
        border
        border-emerald-200/70
        bg-emerald-50/40
        dark:border-emerald-400/10
        dark:bg-emerald-400/[0.025]
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
          border-b
          border-emerald-100
          bg-emerald-100/55
          px-3
          py-2
          dark:border-emerald-400/10
          dark:bg-emerald-400/[0.055]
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
              text-emerald-600
              shadow-sm
              dark:bg-white/[0.06]
              dark:text-emerald-300
            "
          >
            <Route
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
                text-emerald-800
                dark:text-emerald-300
              "
            >
              Chaussures
            </div>

            <div
              className="
                text-[8.5px]
                text-emerald-600/70
                dark:text-emerald-300/50
              "
            >
              Running & trail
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
            text-emerald-700
            shadow-sm
            dark:bg-white/[0.07]
            dark:text-emerald-300
          "
        >
          {shoes.length}
        </span>
      </div>

      <div className="space-y-2 p-2">
        {shoes.length === 0 ? (
          <EmptyEquipment />
        ) : (
          shoes.map(
            shoe => (
              <ShoeRow
                key={shoe.id}
                shoe={shoe}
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
                  value={shoeBrand}
                  onChange={setShoeBrand}
                />

                <MiniInput
                  placeholder="Modèle"
                  value={shoeModel}
                  onChange={setShoeModel}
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
                    value={shoeCategory}
                    onChange={
                      event =>
                        setShoeCategory(
                          event.target.value as
                            | 'road'
                            | 'trail'
                            | 'mixed',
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

                    <option value="trail">
                      Trail
                    </option>

                    <option value="mixed">
                      Mixte
                    </option>
                  </select>
                </label>

                <MiniInput
                  placeholder="Km actuels"
                  value={shoeDistance}
                  onChange={setShoeDistance}
                  type="number"
                />

                <MiniInput
                  placeholder="Alerte à partir de (km)"
                  value={
                    shoeWarningDistance
                  }
                  onChange={
                    setShoeWarningDistance
                  }
                  type="number"
                />

                <MiniInput
                  placeholder="Km maximum"
                  value={shoeMaxDistance}
                  onChange={
                    setShoeMaxDistance
                  }
                  type="number"
                />
              </>
            }
            onAdd={addShoe}
          />
        )}
      </div>
    </div>
  )
}
