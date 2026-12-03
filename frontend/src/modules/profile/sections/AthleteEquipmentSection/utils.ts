export function createEquipmentId(): string {
  const cryptoApi =
    globalThis.crypto

  if (
    cryptoApi
    && typeof cryptoApi.randomUUID
      === 'function'
  ) {
    return cryptoApi.randomUUID()
  }

  return [
    'equipment',
    Date.now().toString(36),
    Math.random()
      .toString(36)
      .slice(2, 10),
  ].join('-')
}


export function shoeCategoryLabel(
  category?: string,
): string {
  switch (category) {
    case 'road':
      return 'Route'
    case 'trail':
      return 'Trail'
    case 'mixed':
      return 'Mixte'
    default:
      return 'Non définie'
  }
}


export function bikeCategoryLabel(
  category?: string,
): string {
  switch (category) {
    case 'road':
      return 'Route'
    case 'gravel':
      return 'Gravel'
    case 'mtb':
      return 'VTT'
    case 'indoor':
      return 'Home trainer'
    default:
      return 'Non défini'
  }
}


export function shoeUsageStatus(
  distanceKm: number,
  warningDistanceKm?: number,
  maxDistanceKm?: number,
): 'ok' | 'warning' | 'critical' {
  if (
    maxDistanceKm !== undefined
    && maxDistanceKm > 0
    && distanceKm >= maxDistanceKm
  ) {
    return 'critical'
  }

  if (
    warningDistanceKm !== undefined
    && warningDistanceKm > 0
    && distanceKm >= warningDistanceKm
  ) {
    return 'warning'
  }

  return 'ok'
}




export function gearName(
  brand: string | undefined,
  model: string,
): string {
  return [
    brand,
    model,
  ]
    .filter(Boolean)
    .join(' ')
}
