/** Allures selon la météo : le coach propose, l'athlète valide ou garde les allures prévues. */

export interface WeatherPace {
  /** info : conseil seul (vent, froid) ; proposed / declined / accepted : allures ajustées à la chaleur. */
  status: 'info' | 'proposed' | 'accepted' | 'declined'
  message: string
  temperature_c: number | null
  percent: number | null
  planned: [string, string] | null
  adjusted: [string, string] | null
  on_watch: boolean
  watch_message?: string | null
}

const url = (sessionId: string) => `/api/training-sessions/${sessionId}/weather-pace`

export async function fetchWeatherPace(sessionId: string): Promise<WeatherPace | null> {
  const response = await fetch(url(sessionId))
  if (!response.ok) throw new Error('Météo indisponible.')
  return response.json() as Promise<WeatherPace | null>
}

export async function decideWeatherPace(sessionId: string, decision: 'accept' | 'decline'): Promise<WeatherPace | null> {
  const response = await fetch(url(sessionId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null
    throw new Error(body?.detail ?? 'Le choix n’a pas pu être enregistré.')
  }
  return response.json() as Promise<WeatherPace | null>
}

export function paceRange(range: [string, string]): string {
  return `${range[0]} à ${range[1]} /km`
}

/** « Aujourd'hui », « Demain », « Après-demain ». */
export function dayWord(date: string, today = new Date()): string {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const [year, month, day] = date.split('-').map(Number)
  const days = Math.round((new Date(year, month - 1, day).getTime() - start.getTime()) / 86_400_000)
  return days <= 0 ? 'Aujourd’hui' : days === 1 ? 'Demain' : 'Après-demain'
}
