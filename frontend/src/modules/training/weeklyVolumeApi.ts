export type WeeklyVolumeDecision =
  | 'full'
  | 'reduced'


export interface WeeklyVolume {
  weekStart: string
  declaredMinutes: number | null
  plannedMinutes: number
  longRunMinutes: number | null
  overrunMinutes: number
  overrun: boolean
  decision: WeeklyVolumeDecision | null
  // Temps des séances déjà faites dans la semaine.
  doneMinutes: number
  hasPlan: boolean
  message: string | null
}


interface WeeklyVolumeApiResponse {
  week_start: string
  declared_minutes: number | null
  planned_minutes: number
  long_run_minutes: number | null
  overrun_minutes: number
  overrun: boolean
  decision: WeeklyVolumeDecision | null
  done_minutes: number
  has_plan: boolean
  message: string | null
}


function toWeeklyVolume(
  data: WeeklyVolumeApiResponse,
): WeeklyVolume {
  return {
    weekStart: data.week_start,
    declaredMinutes: data.declared_minutes,
    plannedMinutes: data.planned_minutes,
    longRunMinutes: data.long_run_minutes,
    overrunMinutes: data.overrun_minutes,
    overrun: data.overrun,
    decision: data.decision,
    doneMinutes: data.done_minutes,
    hasPlan: data.has_plan,
    message: data.message,
  }
}


async function errorDetail(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data =
      (await response.json()) as { detail?: unknown }

    if (typeof data.detail === 'string') {
      return data.detail
    }
  } catch {
    // Réponse sans JSON : message générique.
  }

  return `${fallback} (${response.status}).`
}


export async function fetchWeeklyVolume(
  weekStart: string,
): Promise<WeeklyVolume> {
  const response = await fetch(
    `/api/coach/weeks/${weekStart}/volume`,
  )

  if (!response.ok) {
    throw new Error(
      await errorDetail(
        response,
        'Impossible de charger le volume de la semaine',
      ),
    )
  }

  return toWeeklyVolume(
    (await response.json()) as WeeklyVolumeApiResponse,
  )
}


export async function decideWeeklyVolume(
  weekStart: string,
  decision: WeeklyVolumeDecision,
  availableMinutes?: number,
): Promise<WeeklyVolume> {
  const response = await fetch(
    `/api/coach/weeks/${weekStart}/volume`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        decision,
        available_minutes: availableMinutes,
      }),
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorDetail(
        response,
        'Impossible de refaire la semaine',
      ),
    )
  }

  return toWeeklyVolume(
    (await response.json()) as WeeklyVolumeApiResponse,
  )
}


export function formatVolumeMinutes(
  minutes: number,
): string {
  const hours =
    Math.floor(minutes / 60)

  const rest =
    Math.round(minutes % 60)

  if (hours === 0) {
    return `${rest} min`
  }

  return rest
    ? `${hours} h ${String(rest).padStart(2, '0')}`
    : `${hours} h`
}


/** Durées proposées : heures pleines, nettement sous le programme, jamais déjà faites. */
export function timeChoices(volume: WeeklyVolume): number[] {
  const choices: number[] = []
  for (let hours = Math.floor(volume.plannedMinutes * 0.92 / 60); hours >= 1 && choices.length < 4; hours -= 1) {
    if (hours * 60 >= volume.doneMinutes + 30) choices.push(hours * 60)
  }
  return choices
}
