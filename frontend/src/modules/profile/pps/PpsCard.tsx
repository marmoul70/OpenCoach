/**
 * Pass Prévention Santé : validité, course qui tombe après la fin, et un
 * nouveau PPS en deux touches (5 € ajoutés à Budget). Formulaire en panneau.
 */

import { ExternalLink, Flag, Pencil, RotateCw, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'

import { refreshBudget } from '../../../core/budget/budgetStore'
import { Field, INPUT } from '../../races/formStyles'
import { PanelForm } from '../PanelForm'

import { deletePps, fetchPps, savePps } from './ppsApi'
import { longDate, ppsCountdown, shortDate, ppsHeadline, ppsRemaining, type Pps } from './ppsText'

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5'
const PILL = 'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--oc-border)] px-3 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-accent)]'
const PPS_SITE = 'https://pps.athle.fr/'

type Mode = 'add' | 'edit' | 'renew'

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function PpsCard() {
  const [pps, setPps] = useState<Pps | null | undefined>(undefined)
  const [mode, setMode] = useState<Mode | null>(null)

  useEffect(() => {
    fetchPps().then(setPps).catch(() => setPps(null))
  }, [])

  if (pps === undefined) return null
  const warn = pps !== null && pps.status !== 'valid'

  return (
    <section className={CARD} aria-label="Ton PPS">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">
          <ShieldCheck className="h-[18px] w-[18px] text-[var(--oc-accent)]" aria-hidden="true" /> Ton PPS
        </h2>
        {pps && (
          <button type="button" className={PILL} onClick={() => setMode('edit')} aria-label="Modifier ton PPS">
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Modifier
          </button>
        )}
      </div>

      {pps === null ? (
        <>
          <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
            Sans licence, le Pass Prévention Santé est demandé pour courir une course hors stade en France. Il coûte 5 € et vaut un an
            pour toutes tes courses. Note-le ici : OpenCoach te prévient avant la fin.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="inline-flex h-10 items-center rounded-full bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white" onClick={() => setMode('add')}>
              Ajouter mon PPS
            </button>
            <a className={`${PILL} h-10`} href={PPS_SITE} target="_blank" rel="noreferrer">
              pps.athle.fr <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </>
      ) : (
        <>
          <p className={`mt-3 text-[20px] font-extrabold leading-tight tracking-[-0.02em] ${warn ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-text)]'}`}>
            {ppsHeadline(pps)}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]" aria-hidden="true">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.round(ppsRemaining(pps) * 100)}%`, background: warn ? 'var(--oc-warning)' : 'var(--oc-accent)' }}
              />
            </div>
            <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[var(--oc-text-secondary)]">{ppsCountdown(pps)}</span>
          </div>
          <p className="mt-2 text-[13px] text-[var(--oc-muted)]">
            Délivré le {longDate(pps.issued_on)}{pps.number ? ` · n° ${pps.number}` : ''}
          </p>

          {pps.uncovered_races.length > 0 && (
            <p className="mt-3 flex items-start gap-2 text-[14px] leading-snug text-[var(--oc-text)]">
              <Flag className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-warning)]" aria-hidden="true" />
              <span>
                {pps.uncovered_races.length > 1 ? 'Tombent après la fin : ' : 'Tombe après la fin : '}
                {pps.uncovered_races.slice(0, 3).map((race, index) => (
                  <span key={race.id}>{index > 0 && ', '}<strong>{race.name}</strong> ({shortDate(race.date)})</span>
                ))}
                {pps.uncovered_races.length > 3 && '…'}. Renouvelle-le avant.
              </span>
            </p>
          )}

          {(warn || pps.uncovered_races.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              <a className={`${PILL} h-10`} href={pps.renew_url} target="_blank" rel="noreferrer">
                Renouveler sur pps.athle.fr <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button type="button" className={`${PILL} h-10`} onClick={() => setMode('renew')}>
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> J’ai mon nouveau PPS
              </button>
            </div>
          )}
        </>
      )}

      {mode && <PpsPanel pps={pps} mode={mode} onClose={() => setMode(null)} onSaved={setPps} />}
    </section>
  )
}

function PpsPanel({ pps, mode, onClose, onSaved }: { pps: Pps | null, mode: Mode, onClose: () => void, onSaved: (pps: Pps | null) => void }) {
  const editing = mode === 'edit' && pps !== null
  const [number, setNumber] = useState(editing ? pps.number ?? '' : '')
  const [issued, setIssued] = useState(editing ? pps.issued_on : today())
  const save = async () => {
    const saved = await savePps({ number: number.trim() || null, issued_on: issued, renewal: mode === 'renew' })
    onSaved(saved)
    void refreshBudget().catch(() => undefined)
  }
  const remove = async () => {
    await deletePps()
    onSaved(null)
    onClose()
  }
  return (
    <PanelForm
      title={mode === 'renew' ? 'Ton nouveau PPS' : editing ? 'Ton PPS' : 'Ajouter ton PPS'}
      saved="PPS enregistré"
      onClose={onClose}
      onSave={save}
      hint={editing
        ? 'Corriger la date ne crée pas de nouvelle dépense.'
        : 'Valable un an à compter de sa délivrance. Les 5 € sont ajoutés à Budget, dans Courses.'}
    >
      <Field label="Date de délivrance">
        <input className={INPUT} type="date" required max={today()} value={issued} onChange={event => setIssued(event.target.value)} />
      </Field>
      <Field label="Numéro" optional>
        <input className={INPUT} value={number} maxLength={40} autoComplete="off" onChange={event => setNumber(event.target.value)} placeholder="Sur ta carte PPS" />
      </Field>
      {editing && (
        <button type="button" className="text-[14px] font-semibold text-[var(--oc-warning)]" onClick={() => { void remove() }}>
          Retirer le PPS
        </button>
      )}
    </PanelForm>
  )
}
