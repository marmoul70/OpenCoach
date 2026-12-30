/** « Le bilan du coach » dans le panneau d'un mois, avec son PDF. */

import { FileDown } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { buildPdf, sharePdf } from '../../core/pdf/simplePdf'
import { bodyFacts, fetchMonthReport, monthReportBlocks, monthReportFileName, programmeFacts, type MonthReport } from './monthReport'

function Facts({ facts }: { facts: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {facts.map(([label, value]) => (
        <div key={label} className="rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2">
          <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
          <dd className="text-[16px] font-bold tabular-nums text-[var(--oc-text)]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function MonthReportSection({ year, month }: { year: number, month: number }) {
  const { toast } = useToast()
  const [report, setReport] = useState<MonthReport | null>(null)
  const [failed, setFailed] = useState(false)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    let alive = true
    setReport(null)
    setFailed(false)
    fetchMonthReport(year, month)
      .then(result => { if (alive) setReport(result) })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [year, month])

  async function download(current: MonthReport) {
    setSharing(true)
    try {
      await sharePdf(buildPdf(monthReportBlocks(current)), monthReportFileName(current), current.title)
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        toast({ type: 'error', title: 'PDF non créé', message: reason instanceof Error ? reason.message : undefined })
      }
    } finally {
      setSharing(false)
    }
  }

  if (failed) return <p className="mt-4 text-[14px] text-[var(--oc-muted)]">Le bilan du coach n’a pas pu être chargé.</p>
  if (!report) return <p className="mt-4 text-[14px] text-[var(--oc-muted)]">Le coach prépare le bilan…</p>
  const body = bodyFacts(report)

  return (
    <section aria-label="Le bilan du coach" className="mt-5 space-y-4">
      <div>
        <h3 className="text-[16px] font-bold text-[var(--oc-text)]">Le bilan du coach</h3>
        <ul className="mt-2 space-y-1.5 text-[14px] leading-snug text-[var(--oc-text)]">
          {report.highlights.map(line => <li key={line} className="flex gap-2"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-accent)]" />{line}</li>)}
        </ul>
      </div>
      <div>
        <h3 className="text-[15px] font-semibold text-[var(--oc-text)]">Programme{report.completion_percent != null ? ` · suivi à ${report.completion_percent} %` : ''}</h3>
        <div className="mt-2"><Facts facts={programmeFacts(report)} /></div>
      </div>
      {body.length > 0 && (
        <div>
          <h3 className="text-[15px] font-semibold text-[var(--oc-text)]">Récupération et forme</h3>
          <div className="mt-2"><Facts facts={body} /></div>
        </div>
      )}
      <div className="rounded-[14px] border border-[var(--oc-border)] px-4 py-3">
        <h3 className="text-[15px] font-semibold text-[var(--oc-text)]">Pour la suite</h3>
        <ul className="mt-1.5 space-y-1.5 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
          {report.advice.map(line => <li key={line}>{line}</li>)}
        </ul>
      </div>
      <button
        type="button"
        onClick={() => void download(report)}
        disabled={sharing}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-semibold text-white disabled:opacity-60"
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        {sharing ? 'Préparation du PDF…' : 'Télécharger le bilan en PDF'}
      </button>
    </section>
  )
}
