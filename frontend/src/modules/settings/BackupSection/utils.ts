


export function formatHumanDate(
  value: string,
): string {
  const date =
    new Date(value)

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return value
  }

  const today =
    new Date()

  const todayStart =
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    )

  const targetStart =
    new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
    )

  const differenceDays =
    Math.round(
      (
        targetStart.getTime()
        - todayStart.getTime()
      )
      / 86_400_000,
    )

  const time =
    new Intl.DateTimeFormat(
      'fr-FR',
      {
        hour: '2-digit',
        minute: '2-digit',
      },
    ).format(date)

  if (differenceDays === 0) {
    return (
      `Aujourd’hui à ${time}`
    )
  }

  if (differenceDays === -1) {
    return (
      `Hier à ${time}`
    )
  }

  if (differenceDays === 1) {
    return (
      `Demain à ${time}`
    )
  }

  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    },
  ).format(date)
}


export function formatBytes(
  bytes: number,
): string {
  if (bytes < 1024) {
    return `${bytes} o`
  }

  if (
    bytes
    < 1024 * 1024
  ) {
    return (
      `${
        (
          bytes / 1024
        ).toFixed(0)
      } Ko`
    )
  }

  return (
    `${
      (
        bytes
        / 1024
        / 1024
      ).toFixed(1).replace('.', ',')
    } Mo`
  )
}


export function getErrorMessage(
  reason: unknown,
  fallback: string,
): string {
  return (
    reason instanceof Error
      ? reason.message
      : fallback
  )
}
