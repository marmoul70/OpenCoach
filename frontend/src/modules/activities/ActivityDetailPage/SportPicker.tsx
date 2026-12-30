/** Pastille du sport d'une sortie, modifiable (ex. ski de fond importé comme course). */

import { useState } from 'react'

import { updateActivitySport } from '../../../core/activities/api'
import { ACTIVITY_SPORT_LABELS } from '../../../core/activities/sportLabels'
import { formatSportType } from '../ActivityPage/utils'

export function SportPicker({ activityId, sportType, onChange, tone = 'card' }: {
  activityId: string
  sportType: string
  onChange: (sportType: string) => void
  /** `night` : sur la carte nuit en tête de page. */
  tone?: 'card' | 'night'
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const options: string[] = ACTIVITY_SPORT_LABELS.includes(sportType as never)
    ? [...ACTIVITY_SPORT_LABELS]
    : [sportType, ...ACTIVITY_SPORT_LABELS]

  async function choose(value: string) {
    if (value === sportType) return
    setSaving(true)
    setError(null)
    try {
      const result = await updateActivitySport(activityId, value)
      onChange(result.sport_type)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Modification impossible.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {/* Sélecteur natif invisible posé sur la pastille : largeur du texte affiché. */}
      <span className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${tone === 'night' ? 'bg-white/10 text-white ring-1 ring-white/15 focus-within:ring-[#a9bcff]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)] ring-1 ring-[var(--oc-border)] focus-within:ring-[var(--oc-accent)]'}`}>
        {/* Nom anglais d'Intervals.icu ou d'un fichier (« TrailRun ») dit en français. */}
        <span>{formatSportType(sportType)}</span>
        <span aria-hidden="true" className={`text-[13px] ${tone === 'night' ? 'text-[var(--oc-night-text-3)]' : 'text-[var(--oc-muted)]'}`}>▾</span>
        <select
          aria-label="Sport de la sortie"
          value={sportType}
          disabled={saving}
          onChange={event => void choose(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-wait"
        >
          {options.map(label => <option key={label} value={label}>{formatSportType(label)}</option>)}
        </select>
      </span>
      {error && <span role="alert" className={`text-[13px] ${tone === 'night' ? 'text-[var(--oc-night-warm)]' : 'text-[var(--oc-danger)]'}`}>{error}</span>}
    </>
  )
}
