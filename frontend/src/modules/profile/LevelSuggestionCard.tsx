import { useEffect, useState } from 'react'
import { TrendingUp } from 'lucide-react'

import { ErrorText } from '../../components/ui/ErrorText'
import type { ApiResponse } from '../../core/api/types'
import { loadAthleteProfile } from '../../core/profile/store'

type Suggestion = NonNullable<ApiResponse<'/api/profile/level-suggestion', 'get'>>

const DISMISS_KEY = 'opencoach.level-suggestion.dismissed'
/** Après un refus, la même proposition attend huit semaines. */
const SILENCE_MS = 56 * 86_400_000

function dismissed(suggestion: Suggestion): boolean {
  try {
    const saved = JSON.parse(window.localStorage.getItem(DISMISS_KEY) ?? '{}') as Record<string, number>
    return Date.now() - (saved[`${suggestion.kind}:${suggestion.proposed}`] ?? 0) < SILENCE_MS
  } catch {
    return false
  }
}

function rememberDismissed(suggestion: Suggestion) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(DISMISS_KEY) ?? '{}') as Record<string, number>
    window.localStorage.setItem(DISMISS_KEY, JSON.stringify({ ...saved, [`${suggestion.kind}:${suggestion.proposed}`]: Date.now() }))
  } catch {
    // Stockage indisponible : la proposition reviendra au prochain chargement.
  }
}

/**
 * Niveau ou tolérance à la fatigue proposé quand les semaines faites le montrent.
 * Rien ne change sans l'accord de l'athlète.
 */
export function LevelSuggestionCard() {
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/profile/level-suggestion')
      .then(response => (response.ok ? response.json() : null))
      .then((payload: Suggestion | null) => {
        if (!cancelled && payload?.effects && !dismissed(payload)) setSuggestion(payload)
      })
      .catch(() => {
        // Proposition facultative : pas d'erreur affichée.
      })
    return () => { cancelled = true }
  }, [])

  if (!suggestion) return null
  const level = suggestion.kind === 'level'

  async function apply(found: Suggestion) {
    setApplying(true)
    setError(null)
    try {
      const response = await fetch('/api/profile/level-suggestion/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: found.kind, proposed: found.proposed }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { detail?: string } | null
        throw new Error(payload?.detail)
      }
      setSuggestion(null)
      await loadAthleteProfile().catch(() => undefined)
    } catch (caught) {
      setError((caught instanceof Error && caught.message) || 'Enregistrement impossible. Réessaie.')
    } finally {
      setApplying(false)
    }
  }

  return (
    <section
      aria-label={level ? 'Proposition de niveau' : 'Proposition de tolérance à la fatigue'}
      className="rounded-[14px] border border-[var(--oc-accent)]/30 bg-[var(--oc-accent-soft)] p-4 text-[14px] lg:p-5"
    >
      <h2 className="flex items-center gap-2 text-[17px] font-bold text-[var(--oc-text)]">
        <TrendingUp size={18} className={`shrink-0 text-[var(--oc-accent)] ${suggestion.raised ? '' : '-scale-y-100'}`} aria-hidden="true" />
        {level ? 'Ton niveau' : 'Ta tolérance à la fatigue'} : {suggestion.current_label} → {suggestion.proposed_label}
      </h2>
      <p className="mt-1.5 leading-[1.5] text-[var(--oc-text-secondary)]">{suggestion.reason}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 leading-[1.5] text-[var(--oc-text)]">
        {suggestion.effects.map(effect => <li key={effect}>{effect}</li>)}
      </ul>
      <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Compte à partir des prochaines semaines créées.</p>
      {error && <ErrorText className="mt-2">{error}</ErrorText>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={applying}
          onClick={() => void apply(suggestion)}
          className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white enabled:active:scale-[0.96] disabled:opacity-50"
        >
          Passer en {suggestion.proposed_label}
        </button>
        <button
          type="button"
          disabled={applying}
          onClick={() => { rememberDismissed(suggestion); setSuggestion(null) }}
          className="min-h-11 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] text-[var(--oc-text-secondary)] enabled:active:scale-[0.96]"
        >
          Garder {suggestion.current_label}
        </button>
      </div>
    </section>
  )
}
