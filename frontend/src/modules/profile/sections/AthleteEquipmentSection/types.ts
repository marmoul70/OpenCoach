export interface AthleteEquipmentSectionProps {
  /** Filigrane quand la section est la carte principale (page Matériel). */
  watermark?: import('react').ReactNode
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

