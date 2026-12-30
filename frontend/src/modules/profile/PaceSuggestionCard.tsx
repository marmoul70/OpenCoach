import { useEffect, useState } from 'react'
import { Gauge } from 'lucide-react'

import { loadAthleteProfile } from '../../core/profile/store'
import { ErrorText } from '../../components/ui/ErrorText'


export interface PaceSuggestion {
  current_vma_kmh: number
  proposed_vma_kmh: number
  faster: boolean
  reason: string
  /** Allures en secondes par kilomètre. */
  paces: { label: string; current: number; proposed: number }[]
}


const DISMISS_KEY = 'opencoach.pace-suggestion.dismissed'
/** Après un refus, la carte ne revient que si la forme a encore bougé. */
const MINIMUM_CHANGE_KMH = 0.3


function dismissedVma(): number | null {
  try {
    return Number(window.localStorage.getItem(DISMISS_KEY)) || null
  } catch {
    return null
  }
}


function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}


function decimal(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}


/**
 * VMA proposée quand l'allure au seuil de la montre s'écarte du programme
 * depuis trois semaines. Rien ne change sans l'accord de l'athlète.
 */
export function PaceSuggestionCard({ onApplied }: { onApplied?: (vmaKmh: number) => void }) {
  const [suggestion, setSuggestion] = useState<PaceSuggestion | null>(null)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/profile/pace-suggestion')
      .then(response => (response.ok ? response.json() : null))
      .then((payload: PaceSuggestion | null) => {
        if (cancelled || !payload?.paces) return
        const refused = dismissedVma()
        if (refused !== null && Math.abs(payload.proposed_vma_kmh - refused) < MINIMUM_CHANGE_KMH) return
        setSuggestion(payload)
      })
      .catch(() => {
        // Proposition facultative : pas d'erreur affichée.
      })
    return () => { cancelled = true }
  }, [])

  if (!suggestion) return null

  async function apply(vmaKmh: number) {
    setApplying(true)
    setError(null)
    try {
      const response = await fetch('/api/profile/pace-suggestion/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vma_kmh: vmaKmh }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { detail?: string } | null
        throw new Error(payload?.detail)
      }
      setSuggestion(null)
      onApplied?.(vmaKmh)
      // La VMA est enregistrée : un rechargement raté n'est pas un échec.
      await loadAthleteProfile().catch(() => undefined)
    } catch (caught) {
      setError((caught instanceof Error && caught.message) || 'Enregistrement impossible. Réessaie.')
    } finally {
      setApplying(false)
    }
  }

  function dismiss(vmaKmh: number) {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(vmaKmh))
    } catch {
      // Stockage indisponible : la proposition reviendra au prochain chargement.
    }
    setSuggestion(null)
  }

  return (
    <section
      aria-label="Proposition d’allures"
      className="rounded-[12px] border border-[var(--oc-accent)]/30 bg-[var(--oc-accent-soft)] p-4 text-[14px]"
    >
      <h2 className="flex items-center gap-2 font-bold text-[var(--oc-text)]">
        <Gauge size={16} className="text-[var(--oc-accent)]" />
        {suggestion.faster ? 'Tes allures peuvent monter' : 'Tes allures sont un peu hautes'}
      </h2>
      <p className="mt-1.5 leading-[1.5] text-[var(--oc-text-secondary)]">{suggestion.reason}</p>

      <table className="mt-3 w-full max-w-md text-left tabular-nums">
        <thead>
          <tr className="text-[13px] text-[var(--oc-muted)]">
            <th className="font-medium">Allure au km</th>
            <th className="font-medium">Actuelle</th>
            <th className="font-medium">Proposée</th>
          </tr>
        </thead>
        <tbody>
          {suggestion.paces.map(pace => (
            <tr key={pace.label}>
              <td className="py-0.5 text-[var(--oc-text-secondary)]">{pace.label}</td>
              <td className="text-[var(--oc-text-secondary)]">{clock(pace.current)}</td>
              <td className="font-semibold text-[var(--oc-text)]">{clock(pace.proposed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[13px] text-[var(--oc-muted)]">
        VMA du profil : {decimal(suggestion.current_vma_kmh)} → {decimal(suggestion.proposed_vma_kmh)} km/h.
        Compte à partir des prochaines séances créées.
      </p>
      {error && <ErrorText className="mt-2">{error}</ErrorText>}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={applying}
          onClick={() => void apply(suggestion.proposed_vma_kmh)}
          className="min-h-10 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[14px] font-semibold text-white disabled:opacity-50"
        >
          Mettre à jour mes allures
        </button>
        <button
          type="button"
          disabled={applying}
          onClick={() => dismiss(suggestion.proposed_vma_kmh)}
          className="min-h-10 rounded-[10px] border border-[var(--oc-border)] px-4 text-[14px] text-[var(--oc-text-secondary)]"
        >
          Garder les miennes
        </button>
      </div>
    </section>
  )
}
