/* Fonctions de formatage partagées par les sections du profil. */

export function formatDuration(
  value: string,
): string {
  const minutes =
    Number(value)

  if (
    !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    return '—'
  }

  const hours =
    Math.floor(
      minutes / 60,
    )

  const rest =
    minutes % 60

  if (hours === 0) {
    return `${rest} min`
  }

  if (rest === 0) {
    return `${hours} h`
  }

  return `${hours}h${String(
    rest,
  ).padStart(2, '0')}`
}
