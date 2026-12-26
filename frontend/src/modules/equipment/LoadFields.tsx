/** Champ poids (haltères, kettlebell) ou résistance (élastique) d'un objet de renfo. */

import { BAND_LEVELS, loadField } from './strengthLoad'

export function LoadFields({ category, kg, band, onKg, onBand, labelClass, fieldClass }: {
  category: string
  kg: string
  band: string
  onKg: (value: string) => void
  onBand: (value: string) => void
  labelClass: string
  fieldClass: string
}) {
  const field = loadField(category)
  if (field === 'kg') {
    return (
      <label className={labelClass}>
        Poids (kg) <span className="font-normal text-[var(--oc-muted)]">· le coach te dira lequel prendre</span>
        <input className={`${fieldClass} mt-1 tabular-nums`} inputMode="decimal" value={kg} placeholder="Ex. 8" onChange={event => onKg(event.target.value)} />
      </label>
    )
  }
  if (field === 'band') {
    return (
      <label className={labelClass}>
        Résistance <span className="font-normal text-[var(--oc-muted)]">· le coach te dira lequel prendre</span>
        <select className={`${fieldClass} mt-1`} value={band} onChange={event => onBand(event.target.value)}>
          <option value="">Je ne sais pas</option>
          {Object.entries(BAND_LEVELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    )
  }
  return null
}
