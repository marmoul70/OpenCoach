const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']

/** Direction d'où vient le vent (convention météo). */
export function windDirection(degrees: number | null | undefined): string | null {
  if (degrees == null || !Number.isFinite(degrees)) return null
  return DIRECTIONS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
}

export function formatTemperature(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${Math.round(value)} °C`
}
