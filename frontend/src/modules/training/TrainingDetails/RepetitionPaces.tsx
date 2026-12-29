import { DetailRow } from '../../../components/ui/DetailPanel'
import type { RepetitionPace, RepetitionReview } from '../../../core/training/api'
import { OUT_TEXT } from '../../../components/ui/indicatorTone'

/** Au-delà, la liste complète s'ouvre dans un panneau latéral. */
const ROWS_IN_PAGE = 6


function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}


function verdict({ status, gap }: RepetitionPace): string {
  if (status === 'in') return 'Dans la cible'
  return `${Math.abs(gap)} s trop ${status === 'fast' ? 'vite' : 'lent'}`
}


function Rows({ rows }: { rows: RepetitionPace[] }) {
  return (
    <ol aria-label="Allure de chaque répétition" className="divide-y divide-[var(--oc-border)] text-[14px]">
      {rows.map(row => (
        <li key={row.number} className="flex items-center gap-3 py-2">
          <span className="w-5 shrink-0 text-[13px] text-[var(--oc-muted)]">{row.number}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold tabular-nums text-[var(--oc-text)]">{clock(row.pace)}/km</span>
            <span className="block text-[13px] text-[var(--oc-muted)]">
              {[
                row.flat_pace != null && `${clock(row.flat_pace)} à plat`,
                row.heart_rate != null && `${row.heart_rate} bpm`,
              ].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span
            className={`shrink-0 text-[13px] font-semibold ${row.status === 'in'
              ? 'text-[var(--oc-accent)]'
              : OUT_TEXT}`}
          >
            {verdict(row)}
          </span>
        </li>
      ))}
    </ol>
  )
}


/** Allure de chaque répétition, comparée à l'allure prescrite. */
export function RepetitionPaces({ review }: { review: RepetitionReview }) {
  const target = `Cible : ${clock(review.fastest)}–${clock(review.slowest)}/km`
  return (
    <>
      <p>{review.summary}</p>
      <p className="mt-0.5 text-[var(--oc-muted)]">{target}</p>
      {review.rows.length <= ROWS_IN_PAGE
        ? <div className="mt-1.5"><Rows rows={review.rows} /></div>
        : (
          <DetailRow
            className="mt-2.5"
            label={`Voir les ${review.rows.length} répétitions`}
            eyebrow="Débrief"
            title="Tes répétitions"
          >
            <p className="mb-2 text-[14px] text-[var(--oc-muted)]">{target}</p>
            <Rows rows={review.rows} />
          </DetailRow>
        )}
    </>
  )
}
