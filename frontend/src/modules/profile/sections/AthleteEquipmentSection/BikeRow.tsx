import {
  Bike,
} from 'lucide-react'

import {
  bikeCategoryLabel,
  gearName,
} from './utils'

import type {
  EquipmentEditorState,
} from './useEquipmentEditor'

import type {
  Equipment,
} from './types'


/** Ligne d’un vélo : distance, entretien, préféré, actions d’édition. */
export function BikeRow({
  bike,
  editor,
}: {
  bike: Equipment['bikes'][number]
  editor: EquipmentEditorState
}) {
  const {
    editing,
    setBikes,
    togglePreferredBike,
  } = editor

  const maintenanceDue =
    bike.maintenanceDistanceKm
    !== undefined
    && bike.maintenanceDistanceKm > 0
    && bike.distanceKm
      >= bike.maintenanceDistanceKm

  const progress =
    bike.maintenanceDistanceKm
    !== undefined
    && bike.maintenanceDistanceKm > 0
      ? Math.min(
          100,
          (
            bike.distanceKm
            / bike.maintenanceDistanceKm
          ) * 100,
        )
      : undefined

  return (
    <div
      key={bike.id}
      className="
        relative
        rounded-[11px]
        border
        border-black/[0.055]
        bg-white
        p-2.5
        shadow-[0_1px_2px_rgba(15,23,42,0.025)]
        dark:border-white/[0.06]
        dark:bg-white/[0.025]
      "
    >
      <div
        className="
          flex
          items-start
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
            bg-sky-50
            text-sky-600
            dark:bg-sky-400/10
            dark:text-sky-300
          "
        >
          <Bike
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
              pr-5
            "
          >
            <span
              className="
                truncate
                text-[10.5px]
                font-semibold
                text-slate-800
                dark:text-slate-100
              "
            >
              {gearName(
                bike.brand,
                bike.model,
              )}
            </span>

            {bike.active && (
              <span
                className="
                  h-1.5
                  w-1.5
                  shrink-0
                  rounded-full
                  bg-emerald-500
                "
              />
            )}
          </div>

          <div
            className="
              mt-0.5
              text-[9px]
              text-slate-400
              dark:text-slate-500
            "
          >
            {bike.distanceKm}
            {bike.maintenanceDistanceKm
              ? ` / ${bike.maintenanceDistanceKm}`
              : ''}
            {' km'}
          </div>
        </div>

        {bike.preferred && (
          <div
            title="Vélo principal"
            className="
              absolute
              right-2.5
              top-2.5
              flex
              h-6
              w-6
              items-center
              justify-center
              rounded-full
              bg-amber-50
              text-[14px]
              text-amber-500
              dark:bg-amber-400/10
            "
          >
            ★
          </div>
        )}
      </div>

      <div
        className="
          mt-2
          flex
          flex-wrap
          items-center
          gap-1.5
        "
      >
        <span
          className="
            rounded-full
            border
            border-sky-200
            bg-sky-50
            px-2
            py-0.5
            text-[8.5px]
            font-semibold
            text-sky-700
            dark:border-sky-400/15
            dark:bg-sky-400/10
            dark:text-sky-300
          "
        >
          {bikeCategoryLabel(
            bike.category,
          )}
        </span>

        <span
          className={`
            inline-flex
            items-center
            gap-1
            rounded-full
            px-2
            py-0.5
            text-[8.5px]
            font-semibold
            ${
              maintenanceDue
                ? `
                  bg-amber-50
                  text-amber-600
                  dark:bg-amber-400/10
                  dark:text-amber-300
                `
                : `
                  bg-emerald-50
                  text-emerald-600
                  dark:bg-emerald-400/10
                  dark:text-emerald-300
                `
            }
          `}
        >
          <span
            className={`
              h-1.5
              w-1.5
              rounded-full
              ${
                maintenanceDue
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }
            `}
          />

          {maintenanceDue
            ? 'Entretien à prévoir'
            : 'OK'}
        </span>
      </div>

      {progress !== undefined && (
        <div
          className="
            mt-2
            h-1
            overflow-hidden
            rounded-full
            bg-slate-100
            dark:bg-white/[0.06]
          "
        >
          <div
            className={`
              h-full
              rounded-full
              ${
                maintenanceDue
                  ? 'bg-amber-500'
                  : 'bg-sky-500'
              }
            `}
            style={{
              width:
                `${progress}%`,
            }}
          />
        </div>
      )}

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
              togglePreferredBike(
                bike.id,
              )
            }
            className="
              rounded-[7px]
              border
              border-black/[0.06]
              bg-slate-50
              px-2
              py-1.5
              text-[8.5px]
              font-medium
              text-slate-600
              dark:border-white/[0.06]
              dark:bg-white/[0.035]
              dark:text-slate-300
            "
          >
            {bike.preferred
              ? '★ Retirer'
              : '☆ Principal'}
          </button>

          <button
            type="button"
            onClick={() =>
              setBikes(
                current =>
                  current.map(
                    item =>
                      item.id
                      === bike.id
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
              border-black/[0.06]
              bg-slate-50
              px-2
              py-1.5
              text-[8.5px]
              font-medium
              text-slate-600
              dark:border-white/[0.06]
              dark:bg-white/[0.035]
              dark:text-slate-300
            "
          >
            {bike.active
              ? 'Désactiver'
              : 'Activer'}
          </button>

          <button
            type="button"
            onClick={() =>
              setBikes(
                current =>
                  current.filter(
                    item =>
                      item.id
                      !== bike.id,
                  ),
              )
            }
            className="
              col-span-2
              rounded-[7px]
              border
              border-red-100
              bg-red-50/60
              px-2
              py-1.5
              text-[8.5px]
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
  )
}
