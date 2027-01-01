/**
 * Fiche d'une montre, ouverte depuis Matériel : ce qu'elle a enregistré dans OpenCoach, et ce que
 * COROS en dit (modèle, numéro de série, garantie). COROS ne donne pas la batterie.
 */

import { Pencil, ShieldCheck, Watch } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { ItemProofs } from './proofs/ItemProofs'
import { fetchWatchDetails, type WatchDetails } from './watchApi'
import { hoursText, longDate, warrantyText } from './watchText'

function Row({ label, value, tone }: { label: string, value: string, tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-[14px] text-[var(--oc-muted)]">{label}</dt>
      <dd className={`select-text text-right text-[15px] font-semibold ${tone ?? 'text-[var(--oc-text)]'}`}>{value}</dd>
    </div>
  )
}

export function WatchPanel({ id, title, priceTag, onEdit, onClose }: {
  id: string
  title: string
  priceTag: React.ReactNode
  onEdit: () => void
  onClose: () => void
}) {
  const [details, setDetails] = useState<WatchDetails | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    fetchWatchDetails(id)
      .then(value => { if (active) setDetails(value) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [id])

  const usage = details?.usage
  const coros = details?.coros
  const warranty = coros?.warranty_until ? warrantyText(coros.warranty_until) : null

  return (
    <PagePanel eyebrow="Montre" title={title} onClose={onClose}>
      <div className="space-y-4">
        <section className="oc-night-glow rounded-[14px] bg-[var(--oc-nav-bg)] p-4 text-white ring-1 ring-white/5 lg:p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-white/10"><Watch className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[13px] text-[var(--oc-night-text-4)]">Avec cette montre</p>
              <p className="text-[17px] font-bold">
                {usage ? `${usage.activities} sortie${usage.activities > 1 ? 's' : ''}` : failed ? 'Indisponible' : 'Chargement…'}
              </p>
            </div>
          </div>
          {usage && usage.activities > 0 && (
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div><dt className="text-[13px] text-[var(--oc-night-text-4)]">Distance</dt><dd className="text-[22px] font-extrabold tabular-nums">{Math.round(usage.distance_km).toLocaleString('fr-FR')} km</dd></div>
              <div><dt className="text-[13px] text-[var(--oc-night-text-4)]">Temps</dt><dd className="text-[22px] font-extrabold tabular-nums">{hoursText(usage.hours)}</dd></div>
            </dl>
          )}
          {usage?.first_day && (
            <p className="mt-3 text-[13px] text-[var(--oc-night-text-2)]">Première sortie le {longDate(usage.first_day)}{usage.last_day ? `, dernière le ${longDate(usage.last_day)}` : ''}.</p>
          )}
        </section>

        <section>
          <h3 className="flex items-center gap-2 text-[15px] font-bold text-[var(--oc-text)]">
            <ShieldCheck className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" /> Chez COROS
          </h3>
          {coros ? (
            <dl className="mt-1 divide-y divide-[var(--oc-border)]">
              {coros.model && <Row label="Modèle" value={coros.model} />}
              {coros.serial && <Row label="Numéro de série" value={coros.serial} />}
              {warranty && <Row label="Garantie" value={warranty.text} tone={warranty.soon ? 'text-[var(--oc-warning)]' : undefined} />}
              <Row label="Utilisée" value="Ces 7 derniers jours" />
            </dl>
          ) : details ? (
            <p className="mt-2 text-[14px] leading-5 text-[var(--oc-text-secondary)]">
              {details.coros_connected
                ? 'COROS ne voit pas cette montre parmi celles utilisées ces 7 derniers jours.'
                : 'Connecte COROS (Réglages → COROS) pour voir le numéro de série et la garantie.'}
            </p>
          ) : null}
          <p className="mt-2 text-[13px] leading-5 text-[var(--oc-muted)]">COROS ne transmet pas le niveau de batterie ni la version du logiciel.</p>
        </section>

        <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3.5 py-2.5">
          <span className="text-[14px] text-[var(--oc-text-secondary)]">Achats</span>
          {priceTag}
        </div>
        <ItemProofs kind="watch" refId={id} />

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] text-[14px] font-semibold text-[var(--oc-text)] hover:border-[var(--oc-border-strong)]"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" /> Modifier
        </button>
      </div>
    </PagePanel>
  )
}
