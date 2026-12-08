import { Lightbulb, MessageSquareText } from 'lucide-react'

import type { ActivityCoachAnalysis } from '../../../core/activities'

import { CARD, CARD_TITLE } from './styles'


export function CoachAnalysisCard({ analysis }: { analysis: ActivityCoachAnalysis | null | undefined }) {
  if (!analysis) return null
  return (
    <section className={CARD} aria-label="Analyse du coach">
      <div className="flex items-center gap-2">
        <MessageSquareText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <h2 className={CARD_TITLE}>Analyse du coach</h2>
      </div>
      <p className="mt-3 text-base font-bold text-[var(--oc-text)]">{analysis.summary}</p>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--oc-text-secondary)]">
        {analysis.observations.map(text => (
          <li key={text} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>{text}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-xl border border-emerald-500/15 bg-emerald-500/[0.05] p-3">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">Conseils pour la suite</h3>
        </div>
        <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[var(--oc-text-secondary)]">
          {analysis.advice.map(text => <li key={text}>{text}</li>)}
        </ul>
      </div>
    </section>
  )
}
