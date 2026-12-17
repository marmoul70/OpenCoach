/** « Ta sortie » : la sortie associée à la course, ses chiffres et l'accès à sa page. */

import { ArrowRight } from 'lucide-react'

import type { ActivityDetailResponse } from '../../../core/activities'
import { buildActivityMetrics } from '../../activities/ActivityDetailPage/activityMetrics'
import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { activityPath } from '../../activities/activityRoute'
import { openPath } from '../../widgets/openPath'


export function RaceActivityCard({ detail }: { detail: ActivityDetailResponse }) {
  const { metrics } = buildActivityMetrics(detail)
  const start = detail.start_at_local ? new Date(detail.start_at_local) : null
  return (
    <section className={CARD} aria-label="Ta sortie">
      <h2 className={CARD_TITLE}>Ta sortie</h2>
      <p className="mt-1 break-words text-[14px] text-[var(--oc-muted)]">
        {detail.name}{start && ` · départ à ${start.getHours()} h ${String(start.getMinutes()).padStart(2, '0')}`}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        {metrics.map(metric => (
          <div key={metric.label} className="min-w-0">
            <dt className="text-[13px] text-[var(--oc-muted)]">{metric.label}</dt>
            <dd className="text-[17px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{metric.value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={() => openPath(activityPath({ provider: detail.provider, providerActivityId: detail.provider_activity_id }))}
        className="mt-4 flex w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-3.5 py-3 text-left transition hover:bg-[var(--oc-surface-hover)]"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-[var(--oc-text)]">Voir toute la sortie</span>
          <span className="block text-[13px] text-[var(--oc-muted)]">Meilleurs efforts, tes passages, export GPX</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
      </button>
    </section>
  )
}
