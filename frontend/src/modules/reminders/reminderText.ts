/** Textes des rappels : dates et délais dits simplement. */

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

function parse(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function localIso(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function dayTile(iso: string): { day: string, month: string } {
  const date = parse(iso)
  return { day: String(date.getDate()), month: MONTHS[date.getMonth()] }
}

export function longDay(iso: string, today: Date): string {
  const date = parse(iso)
  const text = `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`
  return date.getFullYear() === today.getFullYear() ? text : `${text} ${date.getFullYear()}`
}

/** « aujourd'hui », « demain », « dans 49 jours ». */
export function countdown(iso: string, today: Date): string {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((parse(iso).getTime() - start.getTime()) / 86_400_000)
  if (days <= 0) return 'aujourd’hui'
  if (days === 1) return 'demain'
  return `dans ${days} jours`
}

/** « 9 h », « 18 h 30 ». */
export function hourLabel(time: string): string {
  const [hours, minutes] = time.split(':')
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`
}
