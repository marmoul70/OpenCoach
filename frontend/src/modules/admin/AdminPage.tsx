/**
 * Page Administration (`/admin`) : comptes, serveur d'e-mails, tâches
 * planifiées, journal des problèmes, sauvegardes et accès internet, sur le même modèle que
 * les Réglages. Réservée à l'administrateur de l'instance : le lien
 * n'apparaît que pour lui et le backend refuse (403) ces routes aux autres
 * comptes.
 */

import {
  Database,
  Globe,
  HeartPulse,
  LayoutDashboard,
  ListChecks,
  Mail,
  MailPlus,
  MessagesSquare,
  Radar,
  Scale,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { PageHeader } from '../../design-system/components/PageHeader'
import { SectionHub, type HubSection } from '../../design-system/components/SectionHub'
import { fetchAccount } from '../auth/api'
import { AccountsSection } from '../settings/AccountsSection'
import { BackupSection } from '../settings/BackupSection'
import { TasksSection } from '../settings/TasksSection'
import { JournalSection } from './JournalSection'
import { HealthSection } from './HealthSection'
import { MailSection } from './MailSection'
import { OverviewSection } from './OverviewSection'
import { fetchAdminOverview } from './overviewApi'
import { FeedbackSection } from './FeedbackSection'
import { LegalSection } from './LegalSection'
import { MonitoringSection } from './MonitoringSection'
import { TunnelSection } from './TunnelSection'
import { InvitationsSection } from '../invitations/InvitationsSection'
import { ADMIN_COUNTS_EVENT } from '../../core/events/badges'


type AdminSection =
  | 'overview' | 'accounts' | 'invitations' | 'messages' | 'mail' | 'legal'
  | 'health' | 'tasks' | 'journal' | 'monitoring' | 'backup' | 'tunnel'

const HEADING = {
  eyebrow: 'Instance OpenCoach',
  title: 'Administration',
  description: 'Le serveur, les athlètes et ce qui attend une action, puis chaque réglage de l’instance : réservé aux administrateurs.',
}

const SECTIONS: HubSection<AdminSection>[] = [
  { id: 'overview', label: 'Vue d’ensemble', description: 'L’état du serveur, ce qui attend une action et les athlètes, en un coup d’œil.', group: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'accounts', label: 'Comptes', description: 'Créer, désactiver les comptes, redéfinir un PIN et choisir les administrateurs.', group: 'Athlètes', icon: Users },
  { id: 'invitations', label: 'Invitations', description: 'Demandes reçues depuis la page de connexion et invitations à envoyer.', group: 'Athlètes', icon: MailPlus },
  { id: 'messages', label: 'Messages', description: 'Problèmes et idées envoyés par les athlètes, et tes réponses.', group: 'Athlètes', icon: MessagesSquare },
  { id: 'health', label: 'Santé du serveur', description: 'Disque, mémoire, sauvegardes, synchros et services en un coup d’œil.', group: 'Serveur', icon: HeartPulse },
  { id: 'journal', label: 'Journal', description: 'Problèmes rencontrés par le serveur, les tâches et l’interface.', group: 'Serveur', icon: ScrollText },
  { id: 'tasks', label: 'Tâches', description: 'Actions automatiques exécutées par OpenCoach.', group: 'Serveur', icon: ListChecks },
  { id: 'backup', label: 'Sauvegardes', description: 'Sauvegardes, export et restauration des données.', group: 'Serveur', icon: Database },
  { id: 'monitoring', label: 'Surveillance', description: 'Être prévenu par un service externe si OpenCoach s’arrête.', group: 'Serveur', icon: Radar },
  { id: 'tunnel', label: 'Accès internet', description: 'Tunnel Cloudflare : coller le jeton, relancer ou couper.', group: 'Serveur', icon: Globe },
  { id: 'mail', label: 'E-mail', description: 'Serveur d’envoi des e-mails et test.', group: 'Réglages', icon: Mail },
  { id: 'legal', label: 'Confidentialité', description: 'Responsable des données, textes publics et registre des traitements.', group: 'Réglages', icon: Scale },
]


/** Pastilles du menu : messages à lire, demandes en attente, problèmes du journal. */
function useAdminBadges(enabled: boolean): HubSection<AdminSection>[] {
  const [counts, setCounts] = useState<Partial<Record<AdminSection, number>>>({})

  useEffect(() => {
    if (!enabled) return
    let active = true
    const load = () => {
      fetchAdminOverview()
        .then(overview => {
          if (active) setCounts({ messages: overview.messages_unread, invitations: overview.invitation_requests, journal: overview.journal_open })
        })
        .catch(() => {})
    }
    load()
    window.addEventListener('popstate', load)
    window.addEventListener(ADMIN_COUNTS_EVENT, load)
    return () => {
      active = false
      window.removeEventListener('popstate', load)
      window.removeEventListener(ADMIN_COUNTS_EVENT, load)
    }
  }, [enabled])

  return SECTIONS.map(section => ({ ...section, badge: counts[section.id] }))
}


export function AdminPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const sections = useAdminBadges(isAdmin === true)

  useEffect(() => {
    let active = true
    fetchAccount()
      .then(account => { if (active) setIsAdmin(account.is_admin) })
      .catch(() => { if (active) setIsAdmin(false) })
    return () => { active = false }
  }, [])

  if (isAdmin) {
    return (
      <SectionHub
        {...HEADING}
        sections={sections}
        renderSection={id => {
          switch (id) {
            case 'overview': return <OverviewSection />
            case 'accounts': return <AccountsSection />
            case 'invitations': return <InvitationsSection />
            case 'messages': return <FeedbackSection />
            case 'mail': return <MailSection />
            case 'health': return <HealthSection />
            case 'tasks': return <TasksSection />
            case 'journal': return <JournalSection />
            case 'monitoring': return <MonitoringSection />
            case 'legal': return <LegalSection />
            case 'backup': return <BackupSection />
            case 'tunnel': return <TunnelSection />
            default: return <OverviewSection />
          }
        }}
      />
    )
  }

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1380px] px-3 py-4 sm:px-5 lg:px-5 lg:py-[18px]">
        <PageHeader {...HEADING} />

        {isAdmin === null ? <LoadingBar /> : (
          <section className="flex items-start gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-[var(--oc-text)]">Réservé à l’administrateur</p>
              <p className="mt-1 text-[14px] text-[var(--oc-muted)]">
                Seuls les administrateurs de cette instance peuvent gérer les comptes, les e-mails, les tâches, le journal et les sauvegardes.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
