/**
 * Administration → Vue d'ensemble : l'état du serveur, ce qui attend une
 * action (messages, demandes d'invitation, journal, contrôles) et les comptes
 * (dernière visite, montre reliée ou non : jamais de marque, de modèle ni de
 * donnée d'entraînement). Chaque élément ouvre sa rubrique.
 */

import { ChevronRight, HeartPulse, MailPlus, MessagesSquare, ScrollText, Watch } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { fetchServerHealth, type ServerHealth } from './healthApi'
import { gaugeTone } from './healthText'
import { fetchAdminOverview, openAdminSection, type AdminOverview, type OverviewAccount, type WatchState } from './overviewApi'
import { accountCounts, lastSeenLabel, plural, sortedAccounts, WATCH_LABELS } from './overviewText'
import { SkeletonBlocks, SkeletonHero, SkeletonList } from '../../components/feedback/Skeletons'
import { ErrorText } from '../../components/ui/ErrorText'

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]'
const SHOWN_ACCOUNTS = 8

const HEADLINE_DOT: Record<ServerHealth['status'], string> = {
  ok: '#7ea0ff',
  warning: 'var(--oc-warning)',
  error: 'var(--oc-danger)',
}

const GAUGE_COLOR = { ok: '#7ea0ff', warning: 'var(--oc-warning)', error: 'var(--oc-danger)' } as const

const WATCH_STYLE: Record<WatchState, string> = {
  linked: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
  stalled: 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]',
  none: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]',
}


export function OverviewSection() {
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [health, setHealth] = useState<ServerHealth | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetchAdminOverview()
      .then(value => { if (active) setOverview(value) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Vue d’ensemble indisponible.') })
    fetchServerHealth().then(value => { if (active) setHealth(value) }).catch(() => {})
    return () => { active = false }
  }, [])

  if (error) return <ErrorText>{error}</ErrorText>
  if (!overview) return <SkeletonBlocks label="Chargement de la vue d’ensemble"><SkeletonHero block="h-16" /><SkeletonList rows={3} /><SkeletonList rows={4} /></SkeletonBlocks>

  const today = new Date()
  const counts = accountCounts(overview.accounts, today)
  const toCheck = health?.checks.filter(check => check.status === 'warning' || check.status === 'error').length ?? null
  const accounts = sortedAccounts(overview.accounts)

  return (
    <div className="space-y-4">
      <ServerCard health={health} />

      <section aria-label="À traiter">
        <h3 className="mb-2 text-[14px] font-semibold text-[var(--oc-muted)]">À traiter</h3>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <TodoTile icon={<MessagesSquare className="h-4 w-4" />} count={overview.messages_unread} label="Messages à lire" section="messages" />
          <TodoTile icon={<MailPlus className="h-4 w-4" />} count={overview.invitation_requests} label="Demandes d’invitation" section="invitations" />
          <TodoTile icon={<ScrollText className="h-4 w-4" />} count={overview.journal_open} label="Problèmes au journal" section="journal" />
          <TodoTile icon={<HeartPulse className="h-4 w-4" />} count={toCheck} label="Contrôles à vérifier" section="health" warn />
        </div>
      </section>

      <section aria-label="Les athlètes" className={CARD}>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <h3 className="text-[16px] font-semibold text-[var(--oc-text)]">Les athlètes</h3>
          <button type="button" onClick={() => openAdminSection('accounts')} className="oc-tap text-[14px] font-semibold text-[var(--oc-accent)]">
            Gérer les comptes
          </button>
        </div>
        <dl className="grid grid-cols-2 gap-2 px-4 pt-3 sm:grid-cols-4">
          <Figure label="Comptes actifs" value={String(counts.active)} />
          <Figure label="Venus cette semaine" value={String(counts.seenThisWeek)} />
          <Figure label="Montre reliée" value={`${counts.linked}/${counts.active}`} />
          <Figure label="Jamais venus" value={String(counts.neverCame)} />
        </dl>
        {counts.stalled > 0 && (
          <p className="mx-4 mt-3 rounded-[10px] bg-[var(--oc-warning-soft)] px-3 py-2 text-[14px] text-[var(--oc-text)]">
            {plural(counts.stalled, 'montre ne se synchronise', 'montres ne se synchronisent')} plus depuis 48 h : l’athlète doit sans doute la relier de nouveau dans ses Réglages.
          </p>
        )}
        <ul className="mt-3 divide-y divide-[var(--oc-border)] border-t border-[var(--oc-border)]">
          {accounts.slice(0, SHOWN_ACCOUNTS).map(account => <AccountRow key={account.id} account={account} today={today} />)}
        </ul>
        {accounts.length > SHOWN_ACCOUNTS && (
          <button
            type="button"
            onClick={() => openAdminSection('accounts')}
            className="flex w-full items-center justify-center gap-1 border-t border-[var(--oc-border)] px-4 py-3 text-[14px] font-semibold text-[var(--oc-accent)]"
          >
            Voir les {accounts.length} comptes
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </section>
      <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
        Pour chaque compte, seuls la dernière visite et l’état de la montre (reliée ou non) sont affichés : ni marque, ni modèle, ni donnée d’entraînement.
      </p>
    </div>
  )
}


function ServerCard({ health }: { health: ServerHealth | null }) {
  return (
    <section
      aria-label="Le serveur"
      className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6"
    >
      <NightWatermark motif="network" />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--oc-night-text-3)]">Le serveur</p>
          {health ? (
            <p className="mt-1 flex items-center gap-2 text-[22px] font-extrabold leading-tight tracking-[-0.02em]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HEADLINE_DOT[health.status] }} aria-hidden="true" />
              {health.headline}
            </p>
          ) : (
            <span role="status" aria-label="Lecture de l’état du serveur" className="oc-skeleton oc-skeleton-night mt-1.5 block h-7 w-52 rounded-[8px]" />
          )}
          {health && (
            <p className="mt-1 text-[13px] text-[var(--oc-night-text-3)]">
              {health.version ? `Version ${health.version} · ` : ''}en service depuis {health.server_uptime}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => openAdminSection('health')}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-white/10 px-3.5 text-[14px] font-semibold text-white transition hover:bg-white/20"
        >
          Détail
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {health && health.gauges.length > 0 && (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
          {health.gauges.map(gauge => {
            const color = GAUGE_COLOR[gaugeTone(gauge.percent)]
            return (
              <div key={gauge.id}>
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="text-[var(--oc-night-text-3)]">{gauge.label}</span>
                  <span className="font-semibold tabular-nums">{Math.round(gauge.percent)} %</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(2, gauge.percent))}%`, background: color }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}


function TodoTile({ icon, count, label, section, warn = false }: { icon: ReactNode, count: number | null, label: string, section: string, warn?: boolean }) {
  const pending = count !== null && count > 0
  const color = !pending ? 'text-[var(--oc-muted)]' : warn ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-accent)]'
  return (
    <button
      type="button"
      onClick={() => openAdminSection(section)}
      className={`${CARD} flex min-h-[92px] flex-col items-start justify-between gap-2 p-3 text-left transition hover:bg-[var(--oc-surface-hover)]`}
    >
      <span className={`flex items-center gap-1.5 text-[13px] font-semibold ${pending ? 'text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>
        <span className={color} aria-hidden="true">{icon}</span>
        {label}
      </span>
      <span className={`text-[26px] font-extrabold leading-none tabular-nums ${color}`}>
        {count === null ? '…' : count === 0 ? <span className="text-[14px] font-semibold">Rien</span> : count}
      </span>
    </button>
  )
}


function Figure({ label, value }: { label: string, value: string }) {
  return (
    <div className="rounded-[10px] bg-[var(--oc-surface-muted)] px-3 py-2">
      <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
      <dd className="mt-0.5 text-[20px] font-bold tabular-nums text-[var(--oc-text)]">{value}</dd>
    </div>
  )
}


function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || '?'
}


function AccountRow({ account, today }: { account: OverviewAccount, today: Date }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-bold ${
          account.active ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'
        }`}
        aria-hidden="true"
      >
        {initials(account.name)}
      </span>
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={`truncate text-[15px] font-semibold ${account.active ? 'text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>{account.name}</span>
          {account.is_self && <span className="shrink-0 text-[13px] text-[var(--oc-muted)]">(toi)</span>}
          {account.is_admin && !account.is_self && <span className="shrink-0 text-[13px] text-[var(--oc-muted)]">· admin</span>}
        </span>
        <span className="block text-[13px] text-[var(--oc-muted)]">
          {account.active ? lastSeenLabel(account.last_seen_on, today) : 'Compte désactivé'}
        </span>
      </span>
      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold ${WATCH_STYLE[account.watch]}`}>
        <Watch className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{WATCH_LABELS[account.watch]}</span>
        <span className="sr-only sm:hidden">{WATCH_LABELS[account.watch]}</span>
        <span aria-hidden="true" className="sm:hidden">{account.watch === 'linked' ? 'Oui' : account.watch === 'stalled' ? 'Arrêt' : 'Non'}</span>
      </span>
    </li>
  )
}
