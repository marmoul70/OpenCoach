/**
 * « Tes records » : les records de course que garde ta montre COROS (temps par distance,
 * plus longue sortie, plus gros dénivelé). Une tuile touchée ouvre la sortie si elle est dans OpenCoach.
 */

import { ChevronRight, Trophy } from 'lucide-react'
import { useEffect } from 'react'

import { activityPath } from '../../activities/activityRoute'
import { openPath } from '../../widgets/openPath'
import { fetchCorosRecords, type CorosRecords } from './corosRecordsApi'
import { SkeletonCard } from '../../../components/feedback/Skeletons'
import { useRemembered } from '../../../core/cache/remembered'

function shortDate(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function CorosRecordsCard() {
  const [data, setData] = useRemembered<CorosRecords | null | undefined>('coros-records', undefined)

  useEffect(() => {
    let active = true
    fetchCorosRecords()
      .then(value => { if (active) setData(value) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [setData])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (data === undefined) return <SkeletonCard lines={5} />
  if (!data || data.records.length === 0) return null

  return (
    <section aria-label="Tes records" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" />
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tes records</h2>
      </div>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">Gardés par ta montre COROS, depuis que tu l’as.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 min-[520px]:grid-cols-3">
        {data.records.map(record => {
          const content = (
            <>
              <span className="block text-[13px] text-[var(--oc-muted)]">{record.label}</span>
              <span className="block text-[19px] font-extrabold tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{record.value}</span>
              <span className="flex items-center justify-between gap-1 text-[13px] text-[var(--oc-text-secondary)]">
                {shortDate(record.day)}
                {record.activity_id && <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />}
              </span>
            </>
          )
          const frame = 'block w-full min-w-0 rounded-[14px] border border-[var(--oc-border)] p-3 text-left'
          return (
            <li key={record.label}>
              {record.activity_id ? (
                <button
                  type="button"
                  aria-label={`${record.label} : ${record.value}, ouvrir la sortie`}
                  onClick={() => openPath(activityPath({ provider: 'coros', providerActivityId: record.activity_id as string }))}
                  className={`${frame} transition hover:border-[var(--oc-border-strong)]`}
                >
                  {content}
                </button>
              ) : <div className={frame}>{content}</div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
