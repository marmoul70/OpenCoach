/**
 * Pass Prévention Santé : validité, course qui tombe après la fin, numéro à
 * copier et certificat. Toutes les actions sont réunies dans un seul menu
 * « Options » ; seul « Renouveler » reste visible quand il est temps.
 */

import { Download, ExternalLink, Flag, Pencil, RotateCw, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { ActionMenuItem } from '../../../components/ui/ActionMenu'
import { refreshBudget } from '../../../core/budget/budgetStore'
import { PRIMARY, openUrl } from '../../documents/fileTools'
import { CopyValue, DocCard, FileLink } from '../../documents/parts'
import { useFilePicker } from '../../documents/useFilePicker'
import { Field, INPUT } from '../../races/formStyles'
import { PanelForm } from '../PanelForm'

import { CERTIFICATE_URL, deleteCertificate, deletePps, fetchPps, savePps, uploadCertificate } from './ppsApi'
import { longDate, ppsCountdown, shortDate, ppsHeadline, ppsRemaining, type Pps } from './ppsText'

const PPS_SITE = 'https://pps.athle.fr/'

type Mode = 'add' | 'edit' | 'renew'

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const ICON = 'h-4 w-4'

export function PpsCard() {
  const [pps, setPps] = useState<Pps | null | undefined>(undefined)
  const [mode, setMode] = useState<Mode | null>(null)
  const reload = () => { fetchPps().then(setPps).catch(() => undefined) }
  const picker = useFilePicker(uploadCertificate, reload)

  useEffect(() => {
    fetchPps().then(setPps).catch(() => setPps(null))
  }, [])

  if (pps === undefined) return null
  const warn = pps !== null && pps.status !== 'valid'
  const certificate = pps?.certificate ?? null

  const actions: ActionMenuItem[] = pps === null ? [] : [
    { key: 'edit', label: 'Modifier', description: 'Date de délivrance et numéro', icon: <Pencil className={ICON} aria-hidden="true" />, onSelect: () => setMode('edit') },
    { key: 'renew', label: 'J’ai mon nouveau PPS', description: '5 € ajoutés à Budget', icon: <RotateCw className={ICON} aria-hidden="true" />, onSelect: () => setMode('renew') },
    { key: 'site', label: 'Renouveler sur pps.athle.fr', icon: <ExternalLink className={ICON} aria-hidden="true" />, onSelect: () => openUrl(pps.renew_url) },
    { key: 'upload', label: certificate ? 'Remplacer le certificat' : 'Ajouter le certificat', description: 'PDF ou photo', icon: <Upload className={ICON} aria-hidden="true" />, onSelect: picker.pick, disabled: picker.busy },
    ...(certificate ? [
      { key: 'download', label: 'Télécharger le certificat', icon: <Download className={ICON} aria-hidden="true" />, onSelect: () => openUrl(`${CERTIFICATE_URL}?download=true`, true) },
      { key: 'remove', label: 'Retirer le certificat', icon: <Trash2 className={ICON} aria-hidden="true" />, onSelect: () => { void deleteCertificate().then(reload) } },
    ] : []),
  ]

  return (
    <DocCard title="Ton PPS" label="Ton PPS" icon={ShieldCheck} actions={actions}>
      {picker.element}
      {pps === null ? (
        <>
          <p className="mt-2 text-[14px] leading-[1.5] text-[var(--oc-muted)]">
            Sans licence, le Pass Prévention Santé est demandé pour courir une course hors stade en France. Il coûte 5 € et vaut un an
            pour toutes tes courses. Note-le ici : OpenCoach te prévient avant la fin.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className={PRIMARY} onClick={() => setMode('add')}>Ajouter mon PPS</button>
            <a className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--oc-accent)]" href={PPS_SITE} target="_blank" rel="noreferrer">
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
          <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Délivré le {longDate(pps.issued_on)}</p>
          {pps.number && <CopyValue label="Numéro" value={pps.number} copyLabel="Copier le numéro du PPS" />}
          {certificate
            ? <FileLink href={CERTIFICATE_URL} name={certificate.file_name} size={certificate.size_bytes} caption="Certificat" />
            : <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Pas encore de certificat : « Options » → « Ajouter le certificat ».</p>}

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
            <a className={`${PRIMARY} mt-3`} href={pps.renew_url} target="_blank" rel="noreferrer">
              Renouveler sur pps.athle.fr <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </>
      )}

      {mode && <PpsPanel pps={pps} mode={mode} onClose={() => setMode(null)} onSaved={setPps} />}
    </DocCard>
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
