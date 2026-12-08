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
        border-[var(--oc-accent)]/30
        bg-[var(--oc-accent-soft)]
       
       
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
          border-b
          border-[var(--oc-accent)]/30
          bg-[var(--oc-accent-soft)]
          px-3
          py-2
         
         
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
              text-[var(--oc-accent)]
              shadow-sm
             
             
            "
          >
            <Route
              className="h-3.5 w-3.5"
            />
          </div>

          <div>
            <div
              className="
                text-[13px]
                font-bold
                                                text-[var(--oc-accent)]
               
              "
            >
              Chaussures
            </div>

            <div
              className="
                text-[8.5px]
                text-[var(--oc-accent)]/70
               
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
            bg-[var(--oc-surface)]
            px-1.5
            text-[13px]
            font-bold
            text-[var(--oc-accent)]
            shadow-sm
           
           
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
                                                                  text-[var(--oc-muted)]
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
