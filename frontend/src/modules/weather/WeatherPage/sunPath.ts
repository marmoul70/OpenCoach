/** Course du soleil sur la journée : heures décimales du lever et du coucher, hauteur de l'arc. Règles pures. */

export function decimalHour(value: string): number | null {
  const match = /T(\d{2}):(\d{2})/.exec(value)
  return match ? Number(match[1]) + Number(match[2]) / 60 : null
}

/** « 8 h 17 ». */
export function clock(hour: number): string {
  const minutes = Math.round(hour * 60)
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

/** Hauteur du soleil entre 0 (horizon) et 1 (midi solaire) ; null la nuit. */
export function sunHeight(hour: number, rise: number, set: number): number | null {
  if (hour < rise || hour > set) return null
  return Math.sin(Math.PI * (hour - rise) / (set - rise))
}
