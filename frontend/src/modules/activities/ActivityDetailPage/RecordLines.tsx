/**
 * Records battus par la sortie, sous le nom dans la carte nuit : une ligne par record
 * (la plus longue distance d'abord), rien s'il n'y en a pas. Chargés après la page.
 */

import { Trophy } from 'lucide-react'
import { useEffect } from 'react'

import { fetchActivityRecords, type ActivityRecord } from '../../../core/activities/recordsApi'
import { useRemembered } from '../../../core/cache/remembered'

export function RecordLines({ activityId }: { activityId: string }) {
  const [records, setRecords] = useRemembered<ActivityRecord[]>(`activity-records:${activityId}`, [])

  useEffect(() => {
    let cancelled = false
    fetchActivityRecords(activityId).then(items => { if (!cancelled) setRecords(items) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [activityId, setRecords])

  if (records.length === 0) return null
  return (
    <ul aria-label="Records" className="mt-3 space-y-1.5">
      {records.slice(0, 3).map(record => (
        <li key={`${record.kind}-${record.label}`} className="flex items-start gap-2 rounded-[12px] bg-white/10 px-3 py-2 ring-1 ring-white/10">
          <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-[#ffcf6e]" aria-hidden="true" />
          <span className="text-[13px] leading-snug">
            <strong className="font-bold text-white">{record.title}</strong>
            <span className="text-[var(--oc-night-text-2)]"> · {record.text}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
