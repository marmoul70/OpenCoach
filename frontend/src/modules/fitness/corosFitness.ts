export const PREDICTION_LABELS: ReadonlyArray<[key: '5k' | '10k' | 'half_marathon' | 'marathon', label: string]> = [
  ['5k', '5 km'],
  ['10k', '10 km'],
  ['half_marathon', 'Semi'],
  ['marathon', 'Marathon'],
]

export function formatRaceTime(seconds: number): string {
  const total = Math.round(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = String(total % 60).padStart(2, '0')
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}`
    : `${minutes}:${secs}`
}

export function formatThresholdPace(seconds: number | null): string | null {
  if (seconds == null || seconds <= 0) return null
  return `${formatRaceTime(seconds)} /km`
}

export function recoveryTone(percent: number): 'good' | 'medium' | 'low' {
  if (percent >= 70) return 'good'
  if (percent >= 40) return 'medium'
  return 'low'
}

export function formatRecoveryDelay(hours: number | null): string | null {
  if (hours == null) return null
  if (hours <= 0) return 'récupération complète'
  if (hours >= 48) return `pleine récupération dans ${Math.round(hours / 24)} jours`
  return `pleine récupération dans ${Math.round(hours)} h`
}

export function formatVo2maxChange(change: number | null): string | null {
  if (change == null) return null
  if (change === 0) return 'stable sur 90 jours'
  return `${change > 0 ? '+' : ''}${change} sur 90 jours`
}
