/**
 * Arrêt pour blessure ou maladie, puis reprise palier par palier.
 */

import { useEffect, useState } from 'react'

import { Check, CircleAlert, Lock, Stethoscope } from 'lucide-react'

import { PagePanel } from '../../../components/ui/DetailPanel'

import {
  addDays,
  extendStop,
  fetchReturnPlan,
  formatMinutes,
  isoDate,
  longDate,
  markRecovered,
  recordFinalCheck,
  recordStep,
  RETURN_UPDATED_EVENT,
  type ReturnPlan,
  type ReturnStep,
} from './returnToTrainingApi'


const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-2.5 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const FIELD = 'w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[14px] text-[var(--oc-text)]'

const KIND_LABEL = { injury: 'Blessure', illness: 'Maladie' } as const


export function ReturnToTrainingCard() {
  const [plan, setPlan] = useState<ReturnPlan | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [version, setVersion] = useState(0)

  useEffect(() => {
    // Arrêt déclaré depuis le check-in (Malade ou Douleur) : on recharge.
    const refresh = () => setVersion(value => value + 1)
    window.addEventListener(RETURN_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(RETURN_UPDATED_EVENT, refresh)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchReturnPlan()
      .then(result => {
        if (!cancelled) setPlan(result)
      })
      .catch(reason => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Reprise indisponible.')
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [version])

  async function run(action: () => Promise<ReturnPlan | null>) {
    setBusy(true)
    setError(null)
    try {
      setPlan(await action())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action impossible pour le moment.')
    } finally {
      setBusy(false)
    }
  }

  // Pas d'arrêt en cours : la déclaration passe par le check-in
  // (widgets Malade et Douleur), sans doublon sur cette page.
  if (!loaded || (!plan && !error)) {
    return null
  }

  return (
    <section
      aria-label="Blessure ou maladie"
      className="mb-3 space-y-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5 text-[var(--oc-text)] sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
          <Stethoscope className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold tracking-[-0.02em]">
            {plan ? `${KIND_LABEL[plan.kind]} · ${plan.status === 'stopped' ? 'arrêt' : 'reprise'}` : 'Blessure ou maladie'}
          </h2>
          <p className="text-[13px] text-[var(--oc-muted)]">
            {plan ? plan.headline : 'Reprise indisponible pour le moment.'}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-[var(--oc-danger-soft)] px-3 py-2 text-[13px] text-[var(--oc-danger)]">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {plan?.status === 'stopped' && (
        <StoppedView
          plan={plan}
          busy={busy}
          onRecovered={() => run(() => markRecovered(plan.constraint_id))}
          onExtend={endDate => run(() => extendStop(plan.constraint_id, endDate))}
        />
      )}

      {plan && (plan.status === 'returning' || plan.status === 'final_check' || plan.status === 'completed') && (
        <Steps plan={plan} />
      )}

      {plan?.status === 'returning' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={PRIMARY}
              disabled={busy || !plan.can_validate}
              onClick={() => run(() => recordStep(plan.constraint_id, true))}
            >
              <Check className="h-4 w-4" />
              Palier passé sans douleur
            </button>
            <button
              type="button"
              className={SECONDARY}
              disabled={busy}
              onClick={() => {
                if (window.confirm('Déclarer une rechute ? Tu redescends d’un palier.')) {
                  run(() => recordStep(plan.constraint_id, false))
                }
              }}
            >
              J’ai eu mal ou rechuté
            </button>
          </div>
          {!plan.can_validate && plan.validate_from && (
            <p className="text-[13px] text-[var(--oc-muted)]">
              Ce palier se valide à partir du {longDate(plan.validate_from)}, après quelques sorties.
            </p>
          )}
        </div>
      )}

      {plan?.status === 'final_check' && (
        <FinalCheck
          plan={plan}
          busy={busy}
          onSubmit={answers => run(() => recordFinalCheck(plan.constraint_id, answers))}
        />
      )}

      {plan && plan.advice.length > 0 && (
        <ul className="space-y-1.5 border-t border-[var(--oc-border)] pt-3 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
          {plan.advice.map(item => (
            <li key={item} className="flex gap-2">
              <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--oc-muted-soft)]" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}


function StoppedView({
  plan,
  busy,
  onRecovered,
  onExtend,
}: {
  plan: ReturnPlan
  busy: boolean
  onRecovered: () => void
  onExtend: (endDate: string) => void
}) {
  const [extending, setExtending] = useState(false)
  const [end, setEnd] = useState(addDays(plan.end_date, 3))

  return (
    <div className="space-y-3">
      <p className="text-[14px] text-[var(--oc-text-secondary)]">
        Depuis le {longDate(plan.start_date)} · fin prévue le {longDate(plan.end_date)}
        {plan.notes ? ` · ${plan.notes}` : ''}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={PRIMARY} disabled={busy} onClick={onRecovered}>
          Je me sens rétabli, je reprends
        </button>
        <button type="button" className={SECONDARY} disabled={busy} onClick={() => setExtending(true)}>
          Prolonger l’arrêt
        </button>
      </div>
      {extending && (
        <PagePanel eyebrow="Reprise" title="Prolonger l’arrêt" onClose={() => setExtending(false)}>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={event => {
            event.preventDefault()
            onExtend(end)
            setExtending(false)
          }}
        >
          <label className="text-[13px] font-medium text-[var(--oc-muted)]">
            Nouvelle fin prévue
            <input type="date" className={`${FIELD} mt-1`} value={end} min={isoDate(new Date())} onChange={event => setEnd(event.target.value)} required />
          </label>
          <button type="submit" className={PRIMARY} disabled={busy}>Valider</button>
        </form>
        </PagePanel>
      )}
    </div>
  )
}


function Steps({ plan }: { plan: ReturnPlan }) {
  return (
    <ol className="space-y-2">
      {plan.steps.map(step => <StepItem key={step.index} step={step} />)}
    </ol>
  )
}


function StepItem({ step }: { step: ReturnStep }) {
  const current = step.state === 'current'
  const facts = [
    step.weekly_minutes ? `≈ ${formatMinutes(step.weekly_minutes)} de course par semaine` : `${Math.round(step.volume_share * 100)} % de ton volume habituel`,
    step.longest_run_minutes ? `sortie la plus longue ${formatMinutes(step.longest_run_minutes)}` : null,
    step.sessions,
  ].filter(Boolean).join(' · ')

  return (
    <li
      aria-current={current ? 'step' : undefined}
      className={`rounded-[12px] border px-3.5 py-3 ${
        current
          ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]'
          : 'border-[var(--oc-border)]'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
            step.state === 'done'
              ? 'bg-[var(--oc-accent-solid)] text-white'
              : current
                ? 'bg-[var(--oc-surface)] text-[var(--oc-accent)] ring-1 ring-[var(--oc-accent)]'
                : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'
          }`}
        >
          {step.state === 'done' ? <Check className="h-3.5 w-3.5" /> : step.state === 'locked' ? <Lock className="h-3 w-3" /> : step.index + 1}
        </span>
        <p className={`text-[14px] font-semibold ${step.state === 'locked' ? 'text-[var(--oc-muted)]' : 'text-[var(--oc-text)]'}`}>
          {step.title}
          {step.state === 'done' && <span className="font-normal text-[var(--oc-muted)]"> · franchi</span>}
          {current && <span className="font-normal text-[var(--oc-accent)]"> · en cours</span>}
        </p>
      </div>
      <p className="mt-1 pl-[34px] text-[13px] text-[var(--oc-muted)]">{facts}</p>
      {current && (
        <ul className="mt-2 list-disc space-y-1 pl-[52px] text-[13px] leading-[1.5] text-[var(--oc-text-secondary)]">
          {step.guidance.map(item => <li key={item}>{item}</li>)}
        </ul>
      )}
    </li>
  )
}


function FinalCheck({
  plan,
  busy,
  onSubmit,
}: {
  plan: ReturnPlan
  busy: boolean
  onSubmit: (answers: { symptoms_free: boolean, feels_ready: boolean, clearance_confirmed: boolean | null }) => void
}) {
  const [symptomsFree, setSymptomsFree] = useState<boolean | null>(plan.symptoms_free)
  const [feelsReady, setFeelsReady] = useState<boolean | null>(plan.feels_ready)
  const [clearance, setClearance] = useState<boolean | null>(plan.clearance_confirmed)
  const answered = symptomsFree !== null && feelsReady !== null && (!plan.requires_clearance || clearance !== null)
  const refused = plan.symptoms_free === false || plan.feels_ready === false || plan.clearance_confirmed === false

  return (
    <div className="space-y-3 rounded-[12px] bg-[var(--oc-surface-muted)] p-3.5">
      <p className="text-[14px] font-bold">Feu vert pour le plan complet</p>
      <YesNo label="Plus aucune douleur ni symptôme ?" value={symptomsFree} onChange={setSymptomsFree} />
      <YesNo label="Tu te sens prêt à reprendre l’intensité ?" value={feelsReady} onChange={setFeelsReady} />
      {plan.requires_clearance && (
        <YesNo label="Ton médecin ou ton kiné est d’accord ?" value={clearance} onChange={setClearance} />
      )}
      {refused && (
        <p className="text-[13px] text-[var(--oc-text-secondary)]">
          Pas encore : reste au dernier palier quelques jours, puis réponds de nouveau.
        </p>
      )}
      <button
        type="button"
        className={PRIMARY}
        disabled={busy || !answered}
        onClick={() => onSubmit({
          symptoms_free: symptomsFree!,
          feels_ready: feelsReady!,
          clearance_confirmed: plan.requires_clearance ? clearance : null,
        })}
      >
        Valider
      </button>
    </div>
  )
}


function YesNo({ label, value, onChange }: { label: string, value: boolean | null, onChange: (value: boolean) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-[14px] text-[var(--oc-text)]">{label}</p>
      <div role="group" aria-label={label} className="flex gap-1">
        {[true, false].map(option => (
          <button
            key={String(option)}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold ring-1 transition ${
              value === option
                ? 'bg-[var(--oc-accent-solid)] text-white ring-[var(--oc-accent)]'
                : 'bg-[var(--oc-surface)] text-[var(--oc-text)] ring-[var(--oc-border)]'
            }`}
          >
            {option ? 'Oui' : 'Non'}
          </button>
        ))}
      </div>
    </div>
  )
}
