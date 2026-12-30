/**
 * Bouton « Comparer » de la page d'une sortie : choisir une autre sortie (au même endroit d'abord),
 * puis les voir côte à côte, dans un panneau.
 */

import { useState } from 'react'
import { ArrowLeft, ArrowLeftRight, ChevronRight } from 'lucide-react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { formatPace } from '../ActivityStreams/format'
import { fetchCompareCandidates, fetchComparison, type CompareCandidates, type CompareCard, type Comparison } from './compareApi'
import { CompareView } from './CompareView'
import { shortDuration } from './compareMath'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'

function CandidateList({ title, items, onPick }: { title: string, items: CompareCard[], onPick: (card: CompareCard) => void }) {
  if (!items.length) return null
  return (
    <section aria-label={title}>
      <h4 className="mb-2 text-[13px] font-bold text-[var(--oc-text)]">{title}</h4>
      <div className="divide-y divide-[var(--oc-border)] overflow-hidden rounded-[12px] border border-[var(--oc-border)]">
        {items.map(card => (
          <button key={card.id} type="button" onClick={() => onPick(card)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left hover:bg-[var(--oc-surface-hover)]">
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">{card.name}</span>
              <span className="block truncate text-[13px] tabular-nums text-[var(--oc-muted)]">
                {[
                  new Date(`${card.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }),
                  card.distance_km != null ? `${card.distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` : null,
                  card.moving_seconds != null ? shortDuration(card.moving_seconds) : null,
                  card.pace_s_per_km != null ? formatPace(card.pace_s_per_km) : null,
                ].filter(Boolean).join(' · ')}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--oc-muted)]" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  )
}

export function CompareButton({ activityId, onOpenActivity }: {
  activityId: string
  onOpenActivity: (card: CompareCard) => void
}) {
  const [open, setOpen] = useState(false)
  const [candidates, setCandidates] = useState<CompareCandidates | null>(null)
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = () => {
    setOpen(true)
    setComparison(null)
    setError(null)
    if (candidates) return
    setLoading(true)
    fetchCompareCandidates(activityId)
      .then(setCandidates)
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Sorties indisponibles.'))
      .finally(() => setLoading(false))
  }

  const pick = (card: CompareCard) => {
    setLoading(true)
    setError(null)
    fetchComparison(activityId, card.id)
      .then(setComparison)
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Comparaison indisponible.'))
      .finally(() => setLoading(false))
  }

  const empty = candidates && !candidates.same_place.length

  return (
    <>
      <button
        type="button"
        onClick={start}
        aria-label="Comparer avec une autre sortie"
        title="Comparer avec une autre sortie"
        className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] p-2 text-[var(--oc-text)] hover:border-[var(--oc-border-strong)]"
      >
        <ArrowLeftRight className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <PagePanel title={comparison ? 'Comparaison' : 'Comparer avec…'} eyebrow="Deux sorties" onClose={() => setOpen(false)}>
          {comparison && (
            <button type="button" onClick={() => setComparison(null)} className="mb-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-accent)]">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Choisir une autre sortie
            </button>
          )}
          {loading && <LoadingLines />}
          {error && <ErrorText>{error}</ErrorText>}
          {!loading && comparison && (
            <CompareView comparison={comparison} onOpenOther={() => { setOpen(false); onOpenActivity(comparison.b) }} />
          )}
          {!loading && !comparison && candidates && (
            <div className="space-y-5">
              <p className="text-[13px] leading-[1.5] text-[var(--oc-muted)]">
                Seulement des sorties comparables : même trace (au moins 70 % en commun) et longueur proche, à 25 % près.
              </p>
              <CandidateList title="Même parcours" items={candidates.same_place} onPick={pick} />
              {empty && <p className="text-[14px] text-[var(--oc-muted)]">Aucune sortie comparable pour l’instant : il faut une autre sortie sur la même trace, de longueur proche.</p>}
            </div>
          )}
        </PagePanel>
      )}
    </>
  )
}
