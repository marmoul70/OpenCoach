import { DetailRow } from '../../../components/ui/DetailPanel'

import type { StepReviewData, StepRow } from './stepReviewApi'
import { OUT_TEXT } from '../../../components/ui/indicatorTone'

/** Au-delà, la liste complète s'ouvre dans un panneau latéral. */
const ROWS_IN_PAGE = 9

const VERDICT: Record<string, string> = {
  ok: 'Conforme',
  short: 'Écourté',
  long: 'Allongé',
  high: 'FC trop haute',
  fast: 'Trop rapide',
  slow: 'Trop lent',
  missing: 'Pas fait',
}


/** L'unité reste collée à son chiffre (« 152 bpm », « 4:46 /km »). */
function glue(text: string): string {
  return text.replace(/ (bpm|\/km|km|min|s)(?=$| |\)|,|·)/g, '\u00a0$1')
}


function Rows({ rows }: { rows: StepRow[] }) {
  return (
    <ol aria-label="Chaque partie de la séance" className="divide-y divide-[var(--oc-border)]">
      {rows.map((row, index) => (
        <li key={`${row.label}-${index}`} className={`py-2 ${row.kind === 'recovery' ? 'text-[var(--oc-muted)]' : ''}`}>
          <div className="flex items-start gap-3">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-[var(--oc-text)]">{row.label}</span>
              <span className="block text-[13px] text-[var(--oc-muted)]">
                {glue(`Prévu ${row.planned}${row.planned_target ? ` · ${row.planned_target}` : ''}`)}
              </span>
              <span className="block text-[13px] tabular-nums text-[var(--oc-text-secondary)]">
                {glue(`Fait ${[row.done, row.pace && `${row.pace} /km`, row.heart_rate].filter(Boolean).join(' · ')}`)}
              </span>
            </span>
            <span
              className={`shrink-0 text-[13px] font-semibold ${row.verdict === 'ok'
                ? 'text-[var(--oc-accent)]'
                : OUT_TEXT}`}
            >
              {VERDICT[row.verdict] ?? row.verdict}
            </span>
          </div>
          {row.note && <p className="mt-1 text-[13px] leading-5 text-[var(--oc-text-secondary)]">{row.note}</p>}
        </li>
      ))}
    </ol>
  )
}


/** Chaque partie de la séance (échauffement, répétitions, récupérations…) face au programme. */
export function StepReviewView({ review }: { review: StepReviewData }) {
  const totals = review.planned_total
    ? `Prévu ${review.planned_total} · fait ${review.done_total}`
    : `Fait ${review.done_total}`
  return (
    <>
      <p>{review.summary}</p>
      {review.notes.map(note => <p key={note} className="mt-1">{note}</p>)}
      <p className="mt-0.5 text-[var(--oc-muted)]">{totals}</p>
      {review.rows.length <= ROWS_IN_PAGE
        ? <div className="mt-1.5 text-[14px]"><Rows rows={review.rows} /></div>
        : (
          <DetailRow
            className="mt-2.5"
            label={`Voir les ${review.rows.length} étapes`}
            eyebrow="Débrief"
            title="Étape par étape"
          >
            <p className="mb-2 text-[14px] text-[var(--oc-muted)]">{totals}</p>
            <div className="text-[14px]"><Rows rows={review.rows} /></div>
          </DetailRow>
        )}
    </>
  )
}
