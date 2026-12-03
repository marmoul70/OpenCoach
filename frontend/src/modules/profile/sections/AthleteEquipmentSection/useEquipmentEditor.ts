import {
  useState,
} from 'react'

import {
  updateAthleteProfile,
} from '../../../../core/profile'

import {
  parseOptionalNumber,
} from '../../../../lib/number'

import {
  createEquipmentId,
} from './utils'

import type {
  Equipment,
} from './types'


/**
 * Édition du matériel (chaussures, vélos, montres) : listes en cours
 * d’édition, champs des formulaires d’ajout, enregistrement et annulation.
 */
export function useEquipmentEditor(
  equipment: Equipment,
) {
  const [
    editing,
    setEditing,
  ] = useState(false)

  const [
    saved,
    setSaved,
  ] = useState(false)

  const [
    shoes,
    setShoes,
  ] = useState(
    equipment.shoes,
  )

  const [
    bikes,
    setBikes,
  ] = useState(
    equipment.bikes,
  )

  const [
    watches,
    setWatches,
  ] = useState(
    equipment.watches,
  )

  const [
    shoeBrand,
    setShoeBrand,
  ] = useState('')

  const [
    shoeModel,
    setShoeModel,
  ] = useState('')

  const [
    shoeDistance,
    setShoeDistance,
  ] = useState('0')

  const [
    shoeMaxDistance,
    setShoeMaxDistance,
  ] = useState('')

  const [
    shoeCategory,
    setShoeCategory,
  ] = useState<
    'road' | 'trail' | 'mixed'
  >('trail')

  const [
    shoeWarningDistance,
    setShoeWarningDistance,
  ] = useState('500')

  const [
    bikeBrand,
    setBikeBrand,
  ] = useState('')

  const [
    bikeModel,
    setBikeModel,
  ] = useState('')

  const [
    bikeCategory,
    setBikeCategory,
  ] = useState<
    'road' | 'gravel' | 'mtb' | 'indoor'
  >('road')

  const [
    bikeDistance,
    setBikeDistance,
  ] = useState('0')

  const [
    bikeMaintenanceDistance,
    setBikeMaintenanceDistance,
  ] = useState('')

  const [
    watchBrand,
    setWatchBrand,
  ] = useState('')

  const [
    watchModel,
    setWatchModel,
  ] = useState('')


  function addShoe() {
    const model =
      shoeModel.trim()

    if (!model) {
      return
    }

    setShoes(
      current => [
        ...current,
        {
          id:
            createEquipmentId(),

          brand:
            shoeBrand.trim()
            || undefined,

          model,
          active: true,
          category: shoeCategory,
          preferred: false,

          distanceKm:
            Number(
              shoeDistance,
            ) || 0,

          warningDistanceKm:
            parseOptionalNumber(
              shoeWarningDistance,
            ),

          maxDistanceKm:
            parseOptionalNumber(
              shoeMaxDistance,
            ),
        },
      ],
    )

    setShoeBrand('')
    setShoeModel('')
    setShoeDistance('0')
    setShoeWarningDistance('500')
    setShoeMaxDistance('')
  }


  function addBike() {
    const model =
      bikeModel.trim()

    if (!model) {
      return
    }

    setBikes(
      current => [
        ...current,
        {
          id:
            createEquipmentId(),

          brand:
            bikeBrand.trim()
            || undefined,

          model,
          active: true,
          category: bikeCategory,
          preferred: false,

          distanceKm:
            Number(
              bikeDistance,
            ) || 0,

          maintenanceDistanceKm:
            parseOptionalNumber(
              bikeMaintenanceDistance,
            ),
        },
      ],
    )

    setBikeBrand('')
    setBikeModel('')
    setBikeDistance('0')
    setBikeMaintenanceDistance('')
  }


  function addWatch() {
    const model =
      watchModel.trim()

    if (!model) {
      return
    }

    setWatches(
      current => [
        ...current,
        {
          id:
            createEquipmentId(),

          brand:
            watchBrand.trim()
            || undefined,

          model,
          active: true,
        },
      ],
    )

    setWatchBrand('')
    setWatchModel('')
  }


  function togglePreferredShoe(
    shoeId: string,
  ) {
    setShoes(
      current => {
        const selected =
          current.find(
            shoe =>
              shoe.id === shoeId,
          )

        if (!selected) {
          return current
        }

        const category =
          selected.category
          ?? '__uncategorized__'

        const nextPreferred =
          !selected.preferred

        return current.map(
          shoe => {
            const shoeCategory =
              shoe.category
              ?? '__uncategorized__'

            if (
              shoeCategory
              !== category
            ) {
              return shoe
            }

            if (
              shoe.id === shoeId
            ) {
              return {
                ...shoe,
                preferred:
                  nextPreferred,
              }
            }

            if (!nextPreferred) {
              return shoe
            }

            return {
              ...shoe,
              preferred: false,
            }
          },
        )
      },
    )
  }


  function togglePreferredBike(
    bikeId: string,
  ) {
    setBikes(
      current => {
        const selected =
          current.find(
            bike =>
              bike.id === bikeId,
          )

        if (!selected) {
          return current
        }

        const category =
          selected.category
          ?? '__uncategorized__'

        const nextPreferred =
          !selected.preferred

        return current.map(
          bike => {
            const currentCategory =
              bike.category
              ?? '__uncategorized__'

            if (
              currentCategory
              !== category
            ) {
              return bike
            }

            if (
              bike.id === bikeId
            ) {
              return {
                ...bike,
                preferred:
                  nextPreferred,
              }
            }

            if (!nextPreferred) {
              return bike
            }

            return {
              ...bike,
              preferred: false,
            }
          },
        )
      },
    )
  }


  async function handleSave() {
    await updateAthleteProfile(
      current => ({
        ...current,

        equipment: {
          shoes,
          bikes,
          watches,
        },
      }),
    )

    setEditing(false)
    setSaved(true)

    window.setTimeout(
      () => setSaved(false),
      2000,
    )
  }


  function handleCancel() {
    setShoes(
      equipment.shoes,
    )

    setBikes(
      equipment.bikes,
    )

    setWatches(
      equipment.watches,
    )

    setEditing(false)
  }

  return {
    editing,
    setEditing,
    saved,
    setSaved,
    shoes,
    setShoes,
    bikes,
    setBikes,
    watches,
    setWatches,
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
    watchBrand,
    setWatchBrand,
    watchModel,
    setWatchModel,
    addShoe,
    addBike,
    addWatch,
    togglePreferredShoe,
    togglePreferredBike,
    handleSave,
    handleCancel,
  }
}


export type EquipmentEditorState =
  ReturnType<typeof useEquipmentEditor>
