


export function formatRelativeSyncTime(
  value: string,
): string {
  const normalizedValue =
    hasTimezoneInformation(
      value,
    )
      ? value
      : `${value}Z`

  const date =
    new Date(
      normalizedValue,
    )

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return 'Date inconnue'
  }

  const elapsedMilliseconds =
    Date.now()
    - date.getTime()

  const elapsedMinutes =
    Math.max(
      0,
      Math.floor(
        elapsedMilliseconds
        / 60_000,
      ),
    )

  if (elapsedMinutes < 1) {
    return "À l'instant"
  }

  if (elapsedMinutes < 60) {
    return (
      `Il y a ${
        elapsedMinutes
      } min`
    )
  }

  const elapsedHours =
    Math.floor(
      elapsedMinutes / 60,
    )

  if (elapsedHours < 24) {
    return (
      elapsedHours === 1
        ? 'Il y a 1 h'
        : (
            `Il y a ${
              elapsedHours
            } h`
          )
    )
  }

  const elapsedDays =
    Math.floor(
      elapsedHours / 24,
    )

  return (
    elapsedDays === 1
      ? 'Il y a 1 jour'
      : (
          `Il y a ${
            elapsedDays
          } jours`
        )
  )
}


function hasTimezoneInformation(
  value: string,
): boolean {
  return (
    value.endsWith('Z')
    || /[+-]\d{2}:\d{2}$/.test(
      value,
    )
  )
}


export function getErrorMessage(
  reason: unknown,
): string {
  return (
    reason instanceof Error
      ? reason.message
      : (
          'Une erreur inattendue '
          + 'est survenue.'
        )
  )
}
