/**
 * Administration → Santé du serveur : la machine, les données et les services
 * en un coup d'œil. Lecture seule ; chaque contrôle renvoie vers la rubrique
 * où le régler.
 */

import { useCallback, useEffect, useState } from 'react'

import { Activity, AlertTriangle, CheckCircle2, ChevronRight, RotateCw, XCircle } from 'lucide-react'

import { fetchServerHealth, type HealthCheck, type HealthStatus, type ServerHealth } from './healthApi'
import { gaugeTone, HEALTH_GROUPS, HEALTH_TARGETS, STATUS_LABELS } from './healthText'

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'
const BUTTON = 'inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 text-[13px] font-semibold text-[var(--oc-accent)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'

const TONE: Record<HealthStatus, string> = {
  ok: 'var(--oc-accent)',
  warning: 'var(--oc-warning)',
  error: 'var(--oc-danger)',
  muted: 'var(--oc-muted)',
}

const SOFT: Record<HealthStatus, string> = {
  ok: 'var(--oc-accent-soft)',
  warning: 'var(--oc-warning-soft)',
  error: 'var(--oc-danger-soft)',
  muted: 'var(--oc-surface-muted)',
}

const REFRESH_MS = 60_000

function openSection(section: string) {
  window.history.pushState(null, '', `/admin?section=${section}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function StatusIcon({ status, size = 18 }: { status: HealthStatus; size?: number }) {
  const props = { size, 'aria-hidden': true, style: { color: TONE[status] } } as const
  if (status === 'error') return <XCircle {...props} />
  if (status === 'warning') return <AlertTriangle {...props} />
  if (status === 'ok') return <CheckCircle2 {...props} />
  return <span aria-hidden="true" className="inline-block size-[10px] rounded-full bg-[var(--oc-border-strong)]" />
}

function CheckRow({ check }: { check: HealthCheck }) {
  const target = check.status !== 'ok' ? HEALTH_TARGETS[check.id] : undefined
  const body = (
    <>
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center"><StatusIcon status={check.status} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[14px] font-semibold text-[var(--oc-text)]">{check.label}</span>
          {check.status !== 'ok' && (
            <span className="text-[13px] font-semibold" style={{ color: TONE[check.status] }}>{STATUS_LABELS[check.status]}</span>
          )}
        </span>
        <span className="mt-0.5 block text-[13px] text-[var(--oc-text-secondary)]">{check.detail}</span>
      </span>
      {target && (
        <span className="flex shrink-0 items-center gap-0.5 self-center text-[13px] font-semibold text-[var(--oc-accent)]">
          {target.label}<ChevronRight size={16} aria-hidden="true" />
        </span>
      )}
    </>
  )
  if (target) {
    return (
      <li>
        <button type="button" onClick={() => openSection(target.section)} className="flex w-full items-start gap-3 py-3 text-left">
          {body}
        </button>
      </li>
    )
  }
  return <li className="flex items-start gap-3 py-3">{body}</li>
}

export function HealthSection() {
  const [health, setHealth] = useState<ServerHealth | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setHealth(await fetchServerHealth())
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'État du serveur indisponible.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load() }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const checkedAt = health ? new Date(health.checked_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-[12px] bg-[var(--oc-danger-soft)] px-3 py-2 text-[13px] text-[var(--oc-danger)]">{error}</p>}

      {health && (
        <section aria-label="État général" className={CARD} style={{ background: SOFT[health.status] }}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5"><StatusIcon status={health.status} size={26} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[18px] font-bold tracking-[-0.01em] text-[var(--oc-text)]">{health.headline}</p>
              <p className="mt-1 text-[13px] text-[var(--oc-text-secondary)]">
                {health.version && <>OpenCoach {health.version} · </>}
                serveur en marche depuis {health.server_uptime}
                {health.machine_uptime && <> · machine allumée depuis {health.machine_uptime}</>}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-[var(--oc-muted)]">Vérifié à {checkedAt}, revérifié chaque minute.</p>
            <button type="button" className={BUTTON} onClick={() => void load()} disabled={loading}>
              <RotateCw size={15} aria-hidden="true" className={loading ? 'animate-spin' : undefined} /> Revérifier
            </button>
          </div>
        </section>
      )}

      {health && health.gauges.length > 0 && (
        <section aria-label="Ressources" className={`${CARD} grid gap-4 sm:grid-cols-3`}>
          {health.gauges.map(gauge => {
            const tone = gaugeTone(gauge.percent)
            return (
              <div key={gauge.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--oc-muted)]">{gauge.label}</p>
                  <p className="text-[18px] font-bold tabular-nums text-[var(--oc-text)]">{gauge.percent}<span className="text-[13px] text-[var(--oc-muted)]"> %</span></p>
                </div>
                <div
                  role="meter" aria-label={`${gauge.label} utilisé`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={gauge.percent}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]"
                >
                  <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, gauge.percent))}%`, background: TONE[tone] }} />
                </div>
                <p className="mt-1 text-[13px] tabular-nums text-[var(--oc-text-secondary)]">{gauge.detail}</p>
              </div>
            )
          })}
        </section>
      )}

      {health && HEALTH_GROUPS.map(group => {
        const checks = health.checks.filter(check => check.group === group.id)
        if (checks.length === 0) return null
        return (
          <section key={group.id} aria-label={group.label} className={CARD}>
            <h3 className="flex items-center gap-2 text-[13px] font-bold text-[var(--oc-muted)]">
              <Activity size={15} aria-hidden="true" /> {group.label}
            </h3>
            <ul className="divide-y divide-[var(--oc-border)]">
              {checks.map(check => <CheckRow key={check.id} check={check} />)}
            </ul>
          </section>
        )
      })}

      {!health && !error && <p className="text-[13px] text-[var(--oc-muted)]">Vérification du serveur…</p>}
    </div>
  )
}
