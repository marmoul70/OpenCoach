export type WeeklyVolumeDecision =
  | 'accepted'
  | 'reduced'


export interface WeeklyVolume {
  weekStart: string
  declaredMinutes: number | null
  plannedMinutes: number
  longRunMinutes: number | null
  overrunMinutes: number
  overrun: boolean
  decision: WeeklyVolumeDecision | null
  requiresDecision: boolean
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
  requires_decision: boolean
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
    requiresDecision: data.requires_decision,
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
      }),
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorDetail(
        response,
        'Impossible d\'enregistrer ta décision',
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
