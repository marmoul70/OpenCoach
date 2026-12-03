import {
  Route,
} from 'lucide-react'

import {
  shoeCategoryLabel,
  shoeUsageStatus,
  gearName,
} from './utils'

import type {
  EquipmentEditorState,
} from './useEquipmentEditor'

import type {
  Equipment,
} from './types'


/** Ligne d’une chaussure : usure, catégorie, préférée, actions d’édition. */
export function ShoeRow({
  shoe,
  editor,
}: {
  shoe: Equipment['shoes'][number]
  editor: EquipmentEditorState
}) {
  const {
    editing,
    setShoes,
    togglePreferredShoe,
  } = editor

  const status =
    shoeUsageStatus(
      shoe.distanceKm,
      shoe.warningDistanceKm,
      shoe.maxDistanceKm,
    )

  const progress =
    shoe.maxDistanceKm
    && shoe.maxDistanceKm > 0
      ? Math.min(
          100,
          (
            shoe.distanceKm
            / shoe.maxDistanceKm
          ) * 100,
        )
      : undefined

  return (
    <div
      key={shoe.id}
      className="
        relative
        overflow-hidden
        rounded-[11px]
        border
        border-black/[0.055]
        bg-white
        shadow-[0_1px_2px_rgba(15,23,42,0.025)]
        dark:border-white/[0.06]
        dark:bg-white/[0.025]
      "
    >
      <div className="p-2.5">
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
              bg-emerald-50
              text-emerald-600
              dark:bg-emerald-400/10
              dark:text-emerald-300
            "
          >
            <Route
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
                min-w-0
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
                  shoe.brand,
                  shoe.model,
                )}
              </span>

              {shoe.active && (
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
              {shoe.distanceKm}
              {shoe.maxDistanceKm
                ? ` / ${shoe.maxDistanceKm}`
                : ''}
              {' km'}
            </div>
          </div>

          {shoe.preferred && (
            <div
              title="Chaussure préférée"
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
              inline-flex
              rounded-full
              border
              border-emerald-200
              bg-emerald-50
              px-2
              py-0.5
              text-[8.5px]
              font-semibold
              text-emerald-700
              dark:border-emerald-400/15
              dark:bg-emerald-400/10
              dark:text-emerald-300
            "
          >
            {shoeCategoryLabel(
              shoe.category,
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
                status === 'critical'
                  ? `
                    bg-red-50
                    text-red-600
                    dark:bg-red-400/10
                    dark:text-red-300
                  `
                  : status === 'warning'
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
                  status
                  === 'critical'
                    ? 'bg-red-500'
                    : status
                      === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }
              `}
            />

            {status === 'critical'
              ? 'À remplacer'
              : status === 'warning'
                ? 'À surveiller'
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
                transition-all
                ${
                  status
                  === 'critical'
                    ? 'bg-red-500'
                    : status
                      === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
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
                togglePreferredShoe(
                  shoe.id,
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
                transition
                hover:bg-slate-100
                dark:border-white/[0.06]
                dark:bg-white/[0.035]
                dark:text-slate-300
              "
            >
              {shoe.preferred
                ? '★ Retirer'
                : '☆ Préférée'}
            </button>

            <button
              type="button"
              onClick={() =>
                setShoes(
                  current =>
                    current.map(
                      item =>
                        item.id
                        === shoe.id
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
                transition
                hover:bg-slate-100
                dark:border-white/[0.06]
                dark:bg-white/[0.035]
                dark:text-slate-300
              "
            >
              {shoe.active
                ? 'Désactiver'
                : 'Activer'}
            </button>

            <button
              type="button"
              onClick={() =>
                setShoes(
                  current =>
                    current.filter(
                      item =>
                        item.id
                        !== shoe.id,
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
                transition
                hover:bg-red-50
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
    </div>
  )
}
