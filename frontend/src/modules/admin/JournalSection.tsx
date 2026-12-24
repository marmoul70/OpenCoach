/**
 * Administration → Journal : problèmes rencontrés par le serveur, les tâches
 * automatiques et l'interface, regroupés. On les copie pour les faire
 * corriger, puis on les marque comme traités ; un problème qui revient
 * repasse tout seul dans « À traiter ».
 */

import { Check, CircleAlert, CircleCheck, Copy, RefreshCw, RotateCcw } from 'lucide-react'

import { ActionMenu } from '../../components/ui/ActionMenu'
import { useCallback, useEffect, useState } from 'react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { DetailRow } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'

import {
  LEVEL_LABELS,
  SOURCE_LABELS,
  fetchProblems,
  formatProblemDate,
  problemsAsText,
  resolveAllProblems,
  setProblemResolved,
  type Problem,
  type ProblemList,
  type ProblemStatus,
} from './problemsApi'


const SECONDARY = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'

const LEVEL_STYLES: Record<Problem['level'], string> = {
  error: 'bg-[var(--oc-danger-soft)] text-[var(--oc-danger)]',
  warning: 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]',
  refused: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]',
}


export function JournalSection() {
  const { toast } = useToast()
  const [status, setStatus] = useState<ProblemStatus>('open')
  const [list, setList] = useState<ProblemList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    try {
      setList(await fetchProblems(status))
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Journal indisponible.')
    } finally {
      setBusy(false)
    }
  }, [status])

  useEffect(() => { void load() }, [load])

  async function copy(problems: Problem[]) {
    try {
      await navigator.clipboard.writeText(problemsAsText(problems))
      toast({ type: 'success', title: 'Copié', message: 'Colle le texte dans ta conversation avec Claude.' })
    } catch {
      toast({ type: 'error', title: 'Copie impossible', message: 'Ouvre le détail et sélectionne le texte.' })
    }
  }

  async function update(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } catch (reason) {
      toast({ type: 'error', title: 'Action impossible', message: reason instanceof Error ? reason.message : undefined })
    }
    await load()
  }

  const problems = list?.problems ?? []

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Problèmes affichés" className="mr-auto flex gap-1 rounded-full bg-[var(--oc-surface-muted)] p-1 ring-1 ring-[var(--oc-border)]">
          {([
            ['open', 'À traiter', list?.open_count],
            ['resolved', 'Traités', list?.resolved_count],
          ] as const).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
              className={`min-h-9 rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition ${status === value ? 'bg-[var(--oc-surface)] text-[var(--oc-text)] shadow-sm ring-1 ring-[var(--oc-border)]' : 'text-[var(--oc-muted)] hover:text-[var(--oc-text)]'}`}
            >
              {label}{count ? ` (${count})` : ''}
            </button>
          ))}
        </div>
        <ActionMenu
          ariaLabel="Options du journal"
          groups={[
            { items: [
              { key: 'reload', label: 'Actualiser', icon: <RefreshCw className="h-4 w-4" aria-hidden="true" />, onSelect: () => void load(), disabled: busy },
              ...(status === 'open' && problems.length > 0 ? [
                { key: 'copy', label: 'Tout copier', description: 'Pour le coller dans une conversation', icon: <Copy className="h-4 w-4" aria-hidden="true" />, onSelect: () => void copy(problems) },
                { key: 'resolve', label: 'Tout marquer traité', icon: <Check className="h-4 w-4" aria-hidden="true" />, onSelect: () => void update(resolveAllProblems), disabled: busy },
              ] : []),
            ] },
          ]}
        />
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-[12px] bg-[var(--oc-danger-soft)] p-3 text-[14px] text-[var(--oc-danger)]">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {!list && !error && <LoadingBar />}

      {list && problems.length === 0 && (
        <div className="flex items-start gap-3 rounded-[12px] border border-[var(--oc-border)] p-4">
          <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          <p className="text-[15px] text-[var(--oc-text)]">
            {status === 'open' ? 'Aucun problème à traiter.' : 'Aucun problème traité pour l’instant.'}
          </p>
        </div>
      )}

      <ul className="space-y-2">
        {problems.map(problem => (
          <li key={problem.id} className="rounded-[12px] border border-[var(--oc-border)] p-4">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className={`rounded-full px-2.5 py-0.5 font-semibold ${LEVEL_STYLES[problem.level]}`}>
                {LEVEL_LABELS[problem.level]}
              </span>
              <span className="text-[var(--oc-muted)]">
                {SOURCE_LABELS[problem.source]} · {formatProblemDate(problem.last_seen_at)}
                {problem.occurrences > 1 && ` · ${problem.occurrences} fois`}
              </span>
            </div>
            <p className="mt-2 text-[15px] font-semibold leading-snug text-[var(--oc-text)] [overflow-wrap:anywhere]">
              {problem.title}
            </p>
            {problem.location && (
              <p className="mt-1 text-[13px] text-[var(--oc-muted)] [overflow-wrap:anywhere]">{problem.location}</p>
            )}
            {problem.detail && (
              <DetailRow label="Détail technique" eyebrow="Journal" className="mt-3">
                <p className="mb-3 text-[15px] font-semibold leading-snug text-[var(--oc-text)] [overflow-wrap:anywhere]">{problem.title}</p>
                <pre className="whitespace-pre-wrap rounded-[10px] bg-[var(--oc-surface-muted)] p-3 text-[13px] leading-relaxed text-[var(--oc-text-secondary)] [overflow-wrap:anywhere]">
                  {problem.detail}
                </pre>
              </DetailRow>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void copy([problem])} className={SECONDARY}>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copier pour Claude
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void update(() => setProblemResolved(problem.id, !problem.resolved))}
                className={SECONDARY}
              >
                {problem.resolved
                  ? <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  : <Check className="h-4 w-4" aria-hidden="true" />}
                {problem.resolved ? 'Remettre à traiter' : 'Marquer traité'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <p className="text-[13px] leading-relaxed text-[var(--oc-muted)]">
        Mots de passe, jetons et e-mails sont masqués. Un problème est effacé 60 jours après sa dernière apparition ; s’il revient après avoir été traité, il repasse dans « À traiter ».
      </p>
    </div>
  )
}
