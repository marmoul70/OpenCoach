/** Carte foncée en tête de Mes documents : où en est chaque papier, d'un coup d'œil. */

import { useEffect } from 'react'

import { Card } from '../../components/ui/Card'
import { NightWatermark } from '../../components/ui/NightWatermark'
import { fetchPps } from '../profile/pps/ppsApi'
import type { Pps } from '../profile/pps/ppsText'
import type { Documents } from './documentsApi'
import { paperLines, papersHeadline } from './papers'
import { useRemembered } from '../../core/cache/remembered'

export function PapersHero({ documents }: { documents: Documents }) {
  // undefined : PPS en cours de lecture (la carte attend pour ne pas dire « à ajouter » à tort).
  const [pps, setPps] = useRemembered<Pps | null | undefined>('pps', undefined)
  useEffect(() => {
    let active = true
    fetchPps().then(value => { if (active) setPps(value) }, () => { if (active) setPps(null) })
    return () => { active = false }
  }, [documents, setPps])

  if (pps === undefined) return null
  const lines = paperLines(pps, documents.licence, documents.identity, documents.emergency)

  return (
    <Card variant="main" tone="night" ariaLabel="Tes papiers" watermark={<NightWatermark motif="papers" />} className="mb-3 lg:mb-5">
      <p className="text-[13px] text-[var(--oc-night-text-4)]">Tes papiers</p>
      <p className="mt-1 text-[24px] font-extrabold leading-tight tracking-[-0.03em]">{papersHeadline(lines)}</p>
      <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {lines.map(line => (
          <li
            key={line.key}
            className={`rounded-[12px] border px-3 py-2.5 ${line.warn ? 'border-[color-mix(in_srgb,var(--oc-night-warm)_45%,transparent)] bg-[color-mix(in_srgb,var(--oc-night-warm)_14%,transparent)]' : 'border-white/[0.12] bg-white/[0.08]'}`}
          >
            <p className="text-[13px] text-[var(--oc-night-text-4)]">{line.label}</p>
            <p className={`mt-0.5 text-[15px] font-semibold leading-snug ${line.warn ? 'text-[var(--oc-night-warm)]' : 'text-white'}`}>{line.text}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
