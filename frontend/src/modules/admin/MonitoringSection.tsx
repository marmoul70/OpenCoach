/**
 * Administration → Surveillance : pulsations envoyées à un service externe
 * (healthchecks.io, Uptime Kuma…). Si elles s'arrêtent — machine éteinte, serveur
 * planté, sauvegarde ratée —, c'est ce service qui prévient, par e-mail ou sur le
 * téléphone. Les adresses sont chiffrées et jamais réaffichées en entier.
 */

import { Activity, DatabaseBackup, Send, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { ActionMenu } from '../../components/ui/ActionMenu'
import { useToast } from '../../components/ui/ToastProvider'
import { readableMoment } from '../invitations/invitationText'
import { fetchMonitoring, saveMonitoring, testPulse, type MonitoringState, type PulseKind } from './monitoringApi'
import { SkeletonBlocks, SkeletonCard } from '../../components/feedback/Skeletons'


const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const FIELD = 'mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2 text-[16px] text-[var(--oc-text)] sm:text-[14px]'
const CARD = 'rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'

const PULSES: { kind: PulseKind, title: string, icon: ReactNode, period: string, text: string }[] = [
  {
    kind: 'heartbeat',
    title: 'Pulsation du serveur',
    icon: <Activity className="h-4 w-4" aria-hidden="true" />,
    period: 'Période 15 min, marge 30 min',
    text: 'Envoyée toutes les 15 minutes, seulement si le serveur répond et lit sa base. Machine éteinte, disque plein, serveur planté ou tâches arrêtées : elle s’arrête, et le service te prévient.',
  },
  {
    kind: 'backup',
    title: 'Pulsation de la sauvegarde',
    icon: <DatabaseBackup className="h-4 w-4" aria-hidden="true" />,
    period: 'Période 1 jour, marge 2 h',
    text: 'Envoyée après chaque sauvegarde de la nuit réussie et relue sans erreur. Une nuit sans sauvegarde : le service te prévient.',
  },
]


export function MonitoringSection() {
  const [state, setState] = useState<MonitoringState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<PulseKind, string>>({ heartbeat: '', backup: '' })
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    let active = true
    fetchMonitoring()
      .then(result => { if (active) setState(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Réglage illisible.') })
    return () => { active = false }
  }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
    } catch (reason) {
      toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Action impossible.' })
    } finally {
      setBusy(false)
    }
  }

  function save() {
    const input: { heartbeat_url?: string, backup_url?: string } = {}
    if (drafts.heartbeat.trim()) input.heartbeat_url = drafts.heartbeat.trim()
    if (drafts.backup.trim()) input.backup_url = drafts.backup.trim()
    void run(async () => {
      setState(await saveMonitoring(input))
      setDrafts({ heartbeat: '', backup: '' })
      toast({ type: 'success', title: 'Surveillance enregistrée.' })
    })
  }

  function remove(kind: PulseKind) {
    void run(async () => {
      setState(await saveMonitoring(kind === 'heartbeat' ? { heartbeat_url: '' } : { backup_url: '' }))
      toast({ type: 'success', title: 'Pulsation retirée.' })
    })
  }

  function test(kind: PulseKind) {
    void run(async () => {
      const result = await testPulse(kind)
      setState(await fetchMonitoring())
      toast(result.ok
        ? { type: 'success', title: 'Pulsation envoyée.', message: 'Vérifie qu’elle apparaît chez le service.' }
        : { type: 'error', title: result.error ?? 'Pulsation impossible.' })
    })
  }

  if (error) return <p className="text-[14px] text-[var(--oc-text-secondary)]">{error}</p>
  if (!state) return <SkeletonBlocks label="Chargement de la surveillance"><SkeletonCard lines={3} /><SkeletonCard lines={2} /></SkeletonBlocks>

  const hasDraft = Boolean(drafts.heartbeat.trim() || drafts.backup.trim())

  return (
    <div className="space-y-4">
      <section className={CARD}>
        <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Être prévenu si OpenCoach s’arrête</h2>
        <p className="mt-1 text-[14px] text-[var(--oc-text-secondary)]">
          Les alertes d’OpenCoach partent de la machine elle-même : si elle s’arrête, plus rien ne part. Un service externe
          attend un signal régulier d’OpenCoach et te prévient quand il ne vient plus.
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[14px] text-[var(--oc-text)]">
          <li>Crée un compte gratuit chez un service de surveillance par pulsation (healthchecks.io, ou Uptime Kuma si tu l’héberges ailleurs que sur cette machine).</li>
          <li>Crée deux contrôles, avec les périodes indiquées ci-dessous, et choisis comment être prévenu (e-mail, téléphone).</li>
          <li>Colle l’adresse de pulsation de chaque contrôle ici, enregistre, puis touche « Tester ».</li>
        </ol>
        <p className="mt-3 text-[13px] text-[var(--oc-muted)]">
          Tu peux aussi faire surveiller l’adresse publique d’OpenCoach par le même service : rien à régler ici.
        </p>
      </section>

      {PULSES.map(pulse => {
        const current = state[pulse.kind]
        return (
          <section key={pulse.kind} className={CARD} aria-label={pulse.title}>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">{pulse.icon}</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-semibold text-[var(--oc-text)]">{pulse.title}</h3>
                <p className="text-[13px] font-medium text-[var(--oc-accent)]">{pulse.period}</p>
              </div>
              {current.url && (
                <ActionMenu
                  compact
                  ariaLabel={`Options : ${pulse.title}`}
                  groups={[{ items: [
                    { key: 'test', label: 'Tester', description: 'Envoyer une pulsation maintenant', icon: <Send className="h-4 w-4" aria-hidden="true" />, onSelect: () => test(pulse.kind), disabled: busy },
                    { key: 'remove', label: 'Retirer', description: 'Plus de pulsation', icon: <Trash2 className="h-4 w-4" aria-hidden="true" />, onSelect: () => remove(pulse.kind), disabled: busy },
                  ] }]}
                />
              )}
            </div>
            <p className="mt-2 text-[14px] text-[var(--oc-text-secondary)]">{pulse.text}</p>
            {current.url ? (
              <p className="mt-2 text-[13px] text-[var(--oc-text)]">
                <span className="font-mono">{current.url}</span>
                {' · '}
                {current.last_at ? `dernière pulsation le ${readableMoment(current.last_at)}` : 'pas encore de pulsation'}
              </p>
            ) : (
              <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Pas d’adresse réglée.</p>
            )}
            {current.error && <p role="status" className="mt-1 text-[13px] text-[var(--oc-warning)]">{current.error}</p>}
            <label className="mt-3 block text-[13px] font-medium text-[var(--oc-muted)]">
              {current.url ? 'Remplacer l’adresse' : 'Adresse de pulsation'}
              <input
                type="url"
                inputMode="url"
                value={drafts[pulse.kind]}
                onChange={event => setDrafts(previous => ({ ...previous, [pulse.kind]: event.target.value }))}
                placeholder="https://…"
                autoComplete="off"
                spellCheck={false}
                className={FIELD}
              />
            </label>
          </section>
        )
      })}

      <button type="button" className={PRIMARY} disabled={busy || !hasDraft} onClick={save}>
        Enregistrer
      </button>
      <p className="text-[13px] text-[var(--oc-muted)]">
        Les adresses contiennent un identifiant secret : elles sont chiffrées et ne sont plus affichées en entier.
      </p>
    </div>
  )
}
