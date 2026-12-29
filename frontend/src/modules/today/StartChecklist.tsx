import { useEffect, useState } from 'react'
import { ArrowRight, Check, X } from 'lucide-react'

import { fetchCorosConnection } from '../../core/integrations/coros'
import { fetchIntervalsConnection } from '../../core/integrations/api'
import { FirstSetup } from '../onboarding/FirstSetup'
import { fetchProgramme } from '../training/programmeApi'
import { startSteps, type StartFacts } from './startSteps'

const HIDDEN_KEY = 'opencoach.start.hidden'

function isHidden(): boolean {
  try { return localStorage.getItem(HIDDEN_KEY) === '1' } catch { return false }
}

function open(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Carte des premiers réglages, en haut d'Aujourd'hui tant qu'il en reste un. */
export function StartChecklist({ raceCount }: { raceCount: number | null }) {
  const [hidden, setHidden] = useState(isHidden)
  const [facts, setFacts] = useState<Omit<StartFacts, 'raceCount'> | null>(null)
  const [setup, setSetup] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (hidden) return
    let active = true
    void Promise.all([
      fetchProgramme().then(programme => programme.status).catch(() => null),
      Promise.allSettled([fetchCorosConnection(), fetchIntervalsConnection()]).then(([coros, intervals]) => {
        if (coros.status === 'rejected' && intervals.status === 'rejected') return null
        const corosLinked = coros.status === 'fulfilled' && coros.value.connected
        const intervalsLinked = intervals.status === 'fulfilled' && intervals.value.configured && intervals.value.enabled
        return corosLinked || intervalsLinked
      }),
    ]).then(([programme, watchLinked]) => {
      if (active) setFacts({ programme, watchLinked })
    })
    return () => { active = false }
  }, [hidden, round])

  if (hidden || !facts) return null
  const steps = startSteps({ ...facts, raceCount })
  if (!steps) return null
  const done = steps.filter(step => step.done).length

  return (
    <section aria-label="Pour bien démarrer" className="rounded-[14px] border border-[var(--oc-accent)]/30 bg-[var(--oc-surface)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Pour bien démarrer</h2>
          <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">{done} sur {steps.length} · le coach a besoin de ces réglages pour préparer tes semaines.</p>
        </div>
        <button
          type="button"
          aria-label="Masquer « Pour bien démarrer »"
          onClick={() => { try { localStorage.setItem(HIDDEN_KEY, '1') } catch { /* masqué jusqu'au prochain chargement */ } setHidden(true) }}
          className="oc-tap -mt-1 shrink-0 rounded-full p-1.5 text-[var(--oc-muted)] hover:text-[var(--oc-text)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <ol className="mt-3 divide-y divide-[var(--oc-border)]">
        {steps.map(step => (
          <li key={step.key}>
            <button
              type="button"
              onClick={() => (step.key === 'profile' && !step.done ? setSetup(true) : open(step.path))}
              className="flex w-full items-center gap-3 py-3 text-left"
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${step.done ? 'bg-[var(--oc-accent-solid)] text-white' : 'border border-[var(--oc-border)] text-[var(--oc-muted)]'}`}>
                {step.done ? <Check className="h-4 w-4" aria-hidden="true" /> : <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15px] font-semibold ${step.done ? 'text-[var(--oc-muted)] line-through' : 'text-[var(--oc-text)]'}`}>{step.title}</span>
                {!step.done && <span className="block text-[13px] leading-snug text-[var(--oc-muted)]">{step.detail}</span>}
              </span>
              {!step.done && <ArrowRight className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ol>
      {setup && <FirstSetup onClose={() => { setSetup(false); setRound(value => value + 1) }} />}
    </section>
  )
}
