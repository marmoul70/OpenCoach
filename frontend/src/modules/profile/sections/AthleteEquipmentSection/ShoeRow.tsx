import { PagePanel } from '../../../../components/ui/DetailPanel'
import { PriceTag } from '../../../budget/PriceTag'

import {
  useState,
} from 'react'

import {
  Route,
} from 'lucide-react'

import {
  MiniInput,
} from '../shared'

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

  const [
    expanded,
    setExpanded,
  ] = useState(false)

  type Shoe = Equipment['shoes'][number]

  function updateShoe(
    changes: Partial<Shoe>,
  ) {
    setShoes(
      current =>
        current.map(
          item =>
            item.id === shoe.id
              ? {
                  ...item,
                  ...changes,
                }
              : item,
        ),
    )
  }

  function optionalNumber(
    value: string,
  ): number | undefined {
    if (!value.trim()) {
      return undefined
    }
    const parsed = Number(value.replace(',', '.'))
    return Number.isFinite(parsed) && parsed >= 0
      ? parsed
      : undefined
  }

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
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        shadow-[0_1px_2px_rgba(15,23,42,0.025)]
       
       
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
              bg-[var(--oc-accent-soft)]
              text-[var(--oc-accent)]
             
             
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
                  text-[13px]
                  font-semibold
                  text-[var(--oc-text)]
                 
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
              {Math.round(shoe.distanceKm).toLocaleString('fr-FR')}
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
              border-[var(--oc-accent)]/30
              bg-[var(--oc-accent-soft)]
              px-2
              py-0.5
              text-[13px]
              font-semibold
              text-[var(--oc-accent)]
             
             
             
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
              text-[13px]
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
                      bg-[var(--oc-accent-soft)]
                      text-[var(--oc-accent)]
                     
                     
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
                      : 'bg-[var(--oc-accent)]'
                }
              `}
            />

            {status === 'critical'
              ? 'À remplacer'
              : status === 'warning'
                ? 'À surveiller'
                : 'OK'}
          </span>

          {!editing && <PriceTag kind="shoe" refId={shoe.id} name={gearName(shoe.brand, shoe.model)} />}
        </div>

        {progress !== undefined && (
          <div
            className="
              mt-2
              h-1
              overflow-hidden
              rounded-full
              bg-[var(--oc-surface-muted)]
             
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
                      : 'bg-[var(--oc-accent)]'
                }
              `}
              style={{
                width:
                  `${progress}%`,
              }}
            />
          </div>
        )}

        {editing && expanded && (
          <PagePanel eyebrow="Chaussures" title={gearName(shoe.brand, shoe.model)} onClose={() => setExpanded(false)}>
          <div
            className="
              grid
              grid-cols-2
              gap-1.5
            "
          >
            <MiniInput
              placeholder="Marque"
              value={shoe.brand ?? ''}
              onChange={
                value =>
                  updateShoe({
                    brand: value,
                  })
              }
            />

            <MiniInput
              placeholder="Modèle"
              value={shoe.model}
              onChange={
                value =>
                  updateShoe({
                    model: value,
                  })
              }
            />

            <label className="col-span-2">
              <span className="mb-1 block text-[13px] font-semibold text-[var(--oc-muted)]">
                Catégorie
              </span>
              <select
                aria-label="Catégorie"
                value={shoe.category ?? 'road'}
                onChange={
                  event =>
                    updateShoe({
                      category:
                        event.target.value as
                          | 'road'
                          | 'trail'
                          | 'mixed',
                    })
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
                <option value="road">Route</option>
                <option value="trail">Trail</option>
                <option value="mixed">Mixte</option>
              </select>
            </label>

            <label>
              <span className="mb-1 block text-[13px] font-semibold text-[var(--oc-muted)]">
                Km actuels
              </span>
              <MiniInput
                placeholder="Km actuels"
                type="number"
                value={String(shoe.distanceKm)}
                onChange={
                  value =>
                    updateShoe({
                      distanceKm:
                        optionalNumber(value) ?? 0,
                    })
                }
              />
            </label>

            <label>
              <span className="mb-1 block text-[13px] font-semibold text-[var(--oc-muted)]">
                Alerte (km)
              </span>
              <MiniInput
                placeholder="Alerte à partir de (km)"
                type="number"
                value={
                  shoe.warningDistanceKm?.toString() ?? ''
                }
                onChange={
                  value =>
                    updateShoe({
                      warningDistanceKm:
                        optionalNumber(value),
                    })
                }
              />
            </label>

            <label className="col-span-2">
              <span className="mb-1 block text-[13px] font-semibold text-[var(--oc-muted)]">
                Km maximum
              </span>
              <MiniInput
                placeholder="Km maximum"
                type="number"
                value={
                  shoe.maxDistanceKm?.toString() ?? ''
                }
                onChange={
                  value =>
                    updateShoe({
                      maxDistanceKm:
                        optionalNumber(value),
                    })
                }
              />
            </label>
          </div>
          <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Pense à enregistrer ton matériel après avoir fermé ce panneau.</p>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="mt-3 h-11 w-full rounded-[10px] bg-[var(--oc-accent)] text-[14px] font-semibold text-white"
          >
            Terminé
          </button>
          </PagePanel>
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
                setExpanded(true)
              }
              className="
                col-span-2
                rounded-[7px]
                border
                border-[var(--oc-accent)]/30
                bg-[var(--oc-accent-soft)]
                px-2
                py-1.5
                text-[13px]
                font-semibold
                text-[var(--oc-accent)]
                transition
                hover:bg-[var(--oc-accent-soft)]
               
              "
            >
              Modifier la paire
            </button>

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
                border-[var(--oc-border)]
                bg-[var(--oc-surface-muted)]
                px-2
                py-1.5
                text-[13px]
                font-medium
                text-[var(--oc-text-secondary)]
                transition
                hover:bg-[var(--oc-surface-hover)]
               
               
               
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
                border-[var(--oc-border)]
                bg-[var(--oc-surface-muted)]
                px-2
                py-1.5
                text-[13px]
                font-medium
                text-[var(--oc-text-secondary)]
                transition
                hover:bg-[var(--oc-surface-hover)]
               
               
               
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
                text-[13px]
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
