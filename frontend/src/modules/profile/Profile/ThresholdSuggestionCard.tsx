import {
  useEffect,
  useState,
} from 'react'

import {
  Activity,
  Check,
  X,
} from 'lucide-react'


export interface ThresholdSuggestion {
  lactate_threshold_bpm: number
  activity_count: number
  current_threshold_bpm: number | null
  current_zone_max_bpm: Record<string, number>
  proposed_zone_max_bpm: Record<string, number>
  reason: string
}


const DISMISS_KEY = 'opencoach.threshold-suggestion.dismissed'
const ZONES = ['z1', 'z2', 'z3', 'z4', 'z5']


function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(DISMISS_KEY)
  } catch {
    return null
  }
}


function writeDismissed(value: string): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, value)
  } catch {
    // Stockage indisponible : la proposition reviendra au prochain chargement.
  }
}


/**
 * Propose le seuil lactique mesuré par la montre et des zones recalées.
 * Rien n'est modifié sans validation de l'athlète.
 */
export function ThresholdSuggestionCard({
  onApply,
}: {
  onApply: (
    suggestion: ThresholdSuggestion,
  ) => Promise<void>
}) {
  const [suggestion, setSuggestion] =
    useState<ThresholdSuggestion | null>(null)
  const [applying, setApplying] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetch('/api/profile/threshold-suggestion')
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: ThresholdSuggestion | null) => {
        if (
          !cancelled
          && payload
          && readDismissed() !== String(payload.lactate_threshold_bpm)
        ) {
          setSuggestion(payload)
        }
      })
      .catch(() => {
        // Proposition facultative : pas d'erreur affichée.
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (!suggestion) {
    return null
  }

  async function handleApply() {
    if (!suggestion) {
      return
    }
    setApplying(true)
    try {
      await onApply(suggestion)
      setSuggestion(null)
    } finally {
      setApplying(false)
    }
  }

  function handleDismiss() {
    if (suggestion) {
      writeDismissed(String(suggestion.lactate_threshold_bpm))
    }
    setSuggestion(null)
  }

  return (
    <section
      aria-label="Proposition de seuil"
      className="
        rounded-[12px]
        border
        border-emerald-500/25
        bg-emerald-500/[0.05]
        p-4
        text-[12px]
        dark:border-emerald-400/25
      "
    >
      <div className="mb-2 flex items-center gap-2 font-bold text-[var(--oc-text)]">
        <Activity size={15} className="text-emerald-600 dark:text-emerald-400" />
        Seuil lactique à mettre à jour
      </div>

      <p className="leading-[1.55] text-[var(--oc-text-secondary)]">
        {suggestion.reason}
      </p>

      <table className="mt-3 w-full text-left text-[11px]">
        <thead>
          <tr className="text-[var(--oc-muted)]">
            <th className="font-medium">Zone (max)</th>
            {ZONES.map((zone) => (
              <th key={zone} className="font-medium">
                {zone.toUpperCase()}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="text-[var(--oc-muted)]">Actuel</td>
            {ZONES.map((zone) => (
              <td key={zone}>
                {suggestion.current_zone_max_bpm[zone] ?? '—'}
              </td>
            ))}
          </tr>
          <tr className="font-semibold text-[var(--oc-text)]">
            <td>Proposé</td>
            {ZONES.map((zone) => (
              <td key={zone}>
                {suggestion.proposed_zone_max_bpm[zone] ?? '—'}
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleApply}
          disabled={applying}
          className="
            inline-flex h-8 items-center gap-1.5
            rounded-[8px]
            border border-emerald-500/25
            bg-emerald-500/[0.1]
            px-3
            text-[11px] font-semibold
            text-emerald-700 dark:text-emerald-400
            disabled:opacity-40
          "
        >
          <Check size={14} />
          Appliquer seuil {suggestion.lactate_threshold_bpm} bpm et zones
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          disabled={applying}
          className="
            inline-flex h-8 items-center gap-1.5
            rounded-[8px]
            border border-[var(--oc-border)]
            px-3
            text-[11px]
            text-[var(--oc-text-secondary)]
          "
        >
          <X size={14} />
          Garder mes valeurs
        </button>
      </div>
    </section>
  )
}
