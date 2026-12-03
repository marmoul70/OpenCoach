import {
  parseOptionalNumber,
} from '../../../lib/number'


export function buildHeartRateZone(
  maximum: string,
): {
  maxBpm: number
} | undefined {
  const maxBpm =
    parseOptionalNumber(
      maximum,
    )

  if (
    maxBpm === undefined
  ) {
    return undefined
  }

  return {
    maxBpm,
  }
}


export function displayValue(
  value: string,
  fallback: string,
): string {
  return value.trim()
    || fallback
}


export function valueWithUnit(
  value: string,
  unit: string,
): string {
  if (!value.trim()) {
    return '—'
  }

  return `${value} ${unit}`
}
