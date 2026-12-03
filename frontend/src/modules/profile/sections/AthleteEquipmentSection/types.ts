export interface AthleteEquipmentSectionProps {
  equipment: {
    shoes: Array<{
      id: string
      brand?: string
      model: string
      active: boolean
      category?: 'road' | 'trail' | 'mixed'
      preferred: boolean
      distanceKm: number
      warningDistanceKm?: number
      maxDistanceKm?: number
    }>

    bikes: Array<{
      id: string
      brand?: string
      model: string
      active: boolean
      category?: 'road' | 'gravel' | 'mtb' | 'indoor'
      preferred: boolean
      distanceKm: number
      maintenanceDistanceKm?: number
    }>

    watches: Array<{
      id: string
      brand?: string
      model: string
      active: boolean
    }>
  }
}



export type Equipment =
  AthleteEquipmentSectionProps['equipment']

