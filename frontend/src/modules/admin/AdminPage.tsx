/**
 * Page Administration (`/admin`) : comptes, serveur d'e-mails, tâches
 * planifiées, journal des problèmes et sauvegardes, sortis des Réglages. Réservée à l'administrateur de
 * l'instance : le lien n'apparaît que pour lui et le backend refuse
 * (403) ces routes aux autres comptes.
 */

import {
  Database,
  ListChecks,
  Mail,
  ScrollText,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { PageHeader } from '../../design-system/components/PageHeader'
import { fetchAccount } from '../auth/api'
import { AccountsSection } from '../settings/AccountsSection'
import { BackupSection } from '../settings/BackupSection'
import { TasksSection } from '../settings/TasksSection'
import { JournalSection } from './JournalSection'
import { MailSection } from './MailSection'


type AdminTab = 'accounts' | 'mail' | 'tasks' | 'journal' | 'backup'


const TABS: { id: AdminTab, label: string, description: string, icon: LucideIcon }[] = [
  { id: 'accounts', label: 'Comptes', description: 'Créer, désactiver les comptes, redéfinir un PIN et choisir les administrateurs.', icon: Users },
  { id: 'mail', label: 'E-mail', description: 'Serveur d’envoi des e-mails et test.', icon: Mail },
  { id: 'tasks', label: 'Tâches', description: 'Actions automatiques exécutées par OpenCoach.', icon: ListChecks },
  { id: 'journal', label: 'Journal', description: 'Problèmes rencontrés par le serveur, les tâches et l’interface.', icon: ScrollText },
  { id: 'backup', label: 'Sauvegardes', description: 'Sauvegardes, export et restauration des données.', icon: Database },
]


export function AdminPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [tab, setTab] = useState<AdminTab>('accounts')

  useEffect(() => {
    let active = true
    fetchAccount()
      .then(account => { if (active) setIsAdmin(account.is_admin) })
      .catch(() => { if (active) setIsAdmin(false) })
    return () => { active = false }
  }, [])

  const current = TABS.find(item => item.id === tab) ?? TABS[0]

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1120px] space-y-3 px-3 py-4 sm:px-5 lg:py-5">
        <PageHeader
          eyebrow="Instance OpenCoach"
          title="Administration"
          description="Comptes, e-mails, tâches automatiques, journal et sauvegardes : réservé aux administrateurs."
        />

        {isAdmin === null && <LoadingBar />}

        {isAdmin === false && (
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

        {isAdmin && (
          <>
            <nav aria-label="Rubriques de l’administration" className="-mx-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
              <div className="flex w-max gap-1.5 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] p-1">
                {TABS.map(item => {
                  const Icon = item.icon
                  const selected = item.id === tab
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setTab(item.id)}
                      className={`flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition ${
                        selected
                          ? 'bg-[var(--oc-accent)] text-white'
                          : 'text-[var(--oc-muted)] hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-text)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </nav>

            <section
              aria-label={current.label}
              className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]"
            >
              <div className="border-b border-[var(--oc-border)] px-4 py-3.5 sm:px-5">
                <h2 className="oc-type-card-title">{current.label}</h2>
                <p className="mt-1 oc-type-secondary">{current.description}</p>
              </div>
              <div className="settings-hub-content p-3 sm:p-4">
                {tab === 'accounts' && <AccountsSection />}
                {tab === 'mail' && <MailSection />}
                {tab === 'tasks' && <TasksSection />}
                {tab === 'journal' && <JournalSection />}
                {tab === 'backup' && <BackupSection />}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
