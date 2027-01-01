/**
 * Profil perso : la carte d'identité. Carte nuit (photo, nom, âge,
 * anniversaire, chiffres depuis le début), puis Toi, Ton compte (identifiant
 * en lecture seule, e-mail), Sécurité (code PIN, appareils) et des raccourcis.
 * Chaque « Modifier » ouvre son formulaire dans un panneau latéral.
 */

import { AtSign, BellRing, BookOpen, Cake, ChevronRight, Download, HeartPulse, House, KeyRound, MonitorSmartphone, Pencil, Settings, Trash2, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useToast } from '../../components/ui/ToastProvider'
import { useHomePlace } from '../../core/map/homePlace'
import { useAthleteProfile } from '../../core/profile'
import { fetchAccount, logoutAllDevices, type AccountInfo } from '../auth/api'
import { fetchNotificationKinds } from '../notifications/notificationPreferencesApi'

import { downloadMyData } from './personal/accountDataApi'
import { Avatar } from './personal/Avatar'
import { DeleteAccountPanel } from './personal/DeleteAccountPanel'
import { HomePanel } from './personal/HomePanel'
import { ageOn, formatDay, fullName, genderLabel, memberSince, nextBirthday } from './personal/identity'
import { EmailPanel, IdentityPanel, PinPanel } from './personal/PersonalPanels'

type PanelKey = 'identity' | 'email' | 'pin' | 'home' | 'delete'

interface Totals {
  activities: number
  distance_km: number
  races: number
  first_activity?: string | null
}

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5'

function goTo(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function EditButton({ onClick, label, text = 'Modifier', night = false, compact = false }: { onClick: () => void, label: string, text?: string, night?: boolean, compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition ${night ? 'bg-white/10 text-[var(--oc-night-text-2)] hover:bg-white/15' : 'border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-accent)] hover:border-[var(--oc-accent)]'}`}
    >
      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> <span className={compact ? 'max-sm:sr-only' : ''}>{text}</span>
    </button>
  )
}

function CardTitle({ children, action }: { children: ReactNode, action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{children}</h2>
      {action}
    </div>
  )
}

function Row({ icon: Icon, label, value, action, first = false }: { icon: LucideIcon, label: string, value: ReactNode, action?: ReactNode, first?: boolean }) {
  return (
    <div className={`flex items-center gap-3 py-3 ${first ? '' : 'border-t border-[var(--oc-border)]'}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
        <p className="truncate text-[15px] font-bold text-[var(--oc-text)]">{value}</p>
      </div>
      {action}
    </div>
  )
}

function BirthdayLine({ birthDate, firstName, notified }: { birthDate: string, firstName: string, notified: boolean | null }) {
  const next = nextBirthday(birthDate, new Date())
  if (!next) {
    return (
      <p className="mt-4 flex items-center gap-3 rounded-[14px] border border-white/10 bg-white/[0.07] px-3.5 py-3 text-[14px] text-[var(--oc-night-text-2)]">
        <Cake className="h-5 w-5 shrink-0 text-[var(--oc-night-text-3)]" aria-hidden="true" />
        Ajoute ta date de naissance : OpenCoach te souhaitera ton anniversaire.
      </p>
    )
  }
  if (next.days === 0) {
    return (
      <div className="mt-4 flex items-center gap-3 rounded-[14px] border border-[rgba(255,190,120,0.35)] bg-[linear-gradient(90deg,rgba(255,176,92,0.22),rgba(255,255,255,0.06))] px-3.5 py-3">
        <Cake className="h-6 w-6 shrink-0 text-[var(--oc-night-warm)]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[16px] font-extrabold">Joyeux anniversaire{firstName.trim() ? ` ${firstName.trim()}` : ''} !</p>
          <p className="text-[13px] text-[var(--oc-night-text-2)]">{next.age} ans aujourd’hui. Une belle sortie pour fêter ça ?</p>
        </div>
      </div>
    )
  }
  return (
    <div className="mt-4 flex items-center gap-3 rounded-[14px] border border-white/10 bg-white/[0.07] px-3.5 py-3">
      <Cake className="h-5 w-5 shrink-0 text-[var(--oc-night-text-3)]" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-[14px] text-[var(--oc-night-text-2)]">
        {next.days === 1 ? 'Ton anniversaire, c’est demain' : <>Ton anniversaire dans <b className="text-white">{next.days} jours</b></>}, le {formatDay(next.date, false)}
      </p>
      {notified !== null && <span className="shrink-0 text-[13px] text-[var(--oc-night-text-4)]">{notified ? 'notif. activée' : 'notif. coupée'}</span>}
    </div>
  )
}

export function PersonalProfile() {
  const profile = useAthleteProfile()
  const { toast } = useToast()
  const [panel, setPanel] = useState<PanelKey | null>(null)
  const [account, setAccount] = useState<AccountInfo | null>(null)
  const [totals, setTotals] = useState<Totals | null>(null)
  const [notified, setNotified] = useState<boolean | null>(null)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const [exporting, setExporting] = useState(false)
  const close = () => setPanel(null)
  const home = useHomePlace()

  useEffect(() => {
    let alive = true
    fetchAccount().then(value => { if (alive) setAccount(value) }).catch(() => undefined)
    fetch('/api/training-stats/totals', { credentials: 'same-origin' })
      .then(response => (response.ok ? response.json() as Promise<Totals> : null))
      .then(value => { if (alive && value) setTotals(value) })
      .catch(() => undefined)
    fetchNotificationKinds()
      .then(kinds => { if (alive) setNotified(kinds.find(kind => kind.key === 'birthday')?.enabled ?? null) })
      .catch(() => undefined)
    return () => { alive = false }
  }, [])

  const identity = profile.identity
  const age = ageOn(identity.birthDate, new Date())
  // Les sorties importées peuvent précéder le compte : la plus ancienne date l'emporte.
  const start = [account?.created_at, totals?.first_activity].filter((value): value is string => Boolean(value)).sort()[0]
  const since = memberSince(start)
  const subtitle = [age != null ? `${age} ans` : null, since ? `suivi depuis ${since}` : null].filter(Boolean).join(' · ')

  const logoutEverywhere = async () => {
    setRevoking(true)
    try {
      await logoutAllDevices()
      window.location.reload()
    } catch (reason) {
      setRevoking(false)
      setConfirmLogout(false)
      toast({ type: 'error', title: 'Déconnexion impossible', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  const exportData = async () => {
    setExporting(true)
    try {
      await downloadMyData()
      toast({ type: 'success', title: 'Archive téléchargée', message: 'Garde-la en lieu sûr : elle contient tes données de santé et tes papiers.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Export impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setExporting(false)
    }
  }

  const figures: [string, string][] = totals
    ? [['Sorties', totals.activities.toLocaleString('fr-FR')], ['Kilomètres', Math.round(totals.distance_km).toLocaleString('fr-FR')], ['Courses', totals.races.toLocaleString('fr-FR')]]
    : []

  return (
    <main className="oc-page-shell space-y-3 lg:space-y-5">
      <header>
        <p className="oc-page-eyebrow">Compte</p>
        <h1 className="oc-page-title">Profil perso</h1>
      </header>

      <section
        aria-label="Ta carte"
        className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:px-7 lg:py-6"
      >
        <NightWatermark motif="track" />
        <div className="flex items-center gap-4">
          <Avatar firstName={identity.firstName} lastName={identity.lastName} avatar={identity.avatar} size={68} />
          <div className="min-w-0 flex-1">
            <p className="text-[24px] font-extrabold [overflow-wrap:break-word] leading-[1.1] tracking-[-0.035em] lg:text-[30px]">{fullName(identity.firstName, identity.lastName)}</p>
            {subtitle && <p className="mt-1 text-[14px] text-[var(--oc-night-text-3)]">{subtitle}</p>}
          </div>
          <span className="self-start"><EditButton onClick={() => setPanel('identity')} label="Modifier ton identité et ta photo" night compact /></span>
        </div>
        <BirthdayLine birthDate={identity.birthDate} firstName={identity.firstName} notified={notified} />
        {figures.length > 0 && (
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {figures.map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-[12px] border border-white/10 bg-white/[0.07] px-3 py-2.5">
                <dt className="text-[13px] text-[var(--oc-night-text-4)]">{label}</dt>
                <dd className="text-[18px] font-extrabold tracking-[-0.03em] tabular-nums lg:text-[20px]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2 lg:gap-5">
        <div className="space-y-3 lg:space-y-5">
          <section className={CARD} aria-label="Toi">
            <CardTitle action={<EditButton onClick={() => setPanel('identity')} label="Modifier ton identité" />}>Toi</CardTitle>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
              {([['Prénom', identity.firstName || '—'], ['Nom', identity.lastName || '—'], ['Naissance', formatDay(identity.birthDate)], ['Sexe', genderLabel(identity.gender)]] as const).map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
                  <dd className="break-words text-[16px] font-bold text-[var(--oc-text)]">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Ta date de naissance sert à te souhaiter ton anniversaire, le jour même.</p>
          </section>

          <section className={CARD} aria-label="Ton domicile">
            <CardTitle>Ton domicile</CardTitle>
            <div className="mt-1">
              <Row
                first
                icon={House}
                label="Adresse · facultatif"
                value={home?.address ?? 'Pas renseignée'}
                action={<EditButton onClick={() => setPanel('home')} label="Modifier ton adresse" text={home ? 'Modifier' : 'Ajouter'} />}
              />
            </div>
            <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Une petite maison sur tes cartes, et « Partir du domicile » pour tracer ou proposer un parcours.</p>
          </section>

          <section className={CARD} aria-label="Ton compte">
            <CardTitle>Ton compte</CardTitle>
            <div className="mt-1">
              <Row first icon={UserRound} label="Identifiant de connexion" value={<span className="font-mono">{account?.username ?? '—'}</span>} action={<span className="shrink-0 text-[13px] text-[var(--oc-muted)]">Non modifiable</span>} />
              <Row icon={AtSign} label="E-mail" value={account?.email || '—'} action={account ? <EditButton onClick={() => setPanel('email')} label="Modifier ton adresse e-mail" /> : undefined} />
            </div>
          </section>
        </div>

        <div className="space-y-3 lg:space-y-5">
          <section className={CARD} aria-label="Sécurité">
            <CardTitle>Sécurité</CardTitle>
            <div className="mt-1">
              <Row first icon={KeyRound} label="Code PIN" value="••••••" action={<EditButton onClick={() => setPanel('pin')} label="Changer ton code PIN" text="Changer" />} />
              <Row
                icon={MonitorSmartphone}
                label="Appareils connectés"
                value="Tous tes appareils"
                action={<button type="button" onClick={() => setConfirmLogout(true)} className="oc-tap shrink-0 text-[13px] font-semibold text-[var(--oc-warning)] hover:underline">Déconnecter</button>}
              />
            </div>
          </section>

          <section className={CARD} aria-label="Tes données">
            <CardTitle>Tes données</CardTitle>
            <div className="mt-1">
              <Row
                first
                icon={Download}
                label="Tout ce que tu as dans OpenCoach"
                value="Une archive ZIP"
                action={<button type="button" disabled={exporting} onClick={() => { void exportData() }} className="oc-tap shrink-0 text-[13px] font-semibold text-[var(--oc-accent)] hover:underline disabled:opacity-60">{exporting ? 'Préparation…' : 'Télécharger'}</button>}
              />
              <Row
                icon={Trash2}
                label="Ton compte et toutes tes données"
                value="Tout effacer"
                action={<button type="button" onClick={() => setPanel('delete')} className="oc-tap shrink-0 text-[13px] font-semibold text-[var(--oc-danger)] hover:underline">Supprimer</button>}
              />
            </div>
            <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Tes données t’appartiennent : tu peux les emporter ou tout effacer, sans rien demander à personne.</p>
          </section>

          <nav className={CARD} aria-label="Aller plus loin">
            <CardTitle>Aller plus loin</CardTitle>
            <ul className="mt-1">
              {([[HeartPulse, 'Profil sportif', '/profile/sport'], [BellRing, 'Notifications', '/settings?section=notifications'], [Settings, 'Réglages', '/settings'], [BookOpen, 'Documentation', '/help']] as const).map(([Icon, label, path], index) => (
                <li key={path} className={index ? 'border-t border-[var(--oc-border)]' : ''}>
                  <a href={path} onClick={event => { event.preventDefault(); goTo(path) }} className="flex items-center gap-3 py-2.5 text-[15px] font-semibold text-[var(--oc-text)]">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                    <span className="flex-1">{label}</span>
                    <ChevronRight className="h-4 w-4 text-[var(--oc-muted)]" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      {panel === 'identity' && <IdentityPanel profile={profile} onClose={close} />}
      {panel === 'email' && account && <EmailPanel email={account.email} onClose={close} onSaved={email => setAccount({ ...account, email })} />}
      {panel === 'home' && <HomePanel home={home} onClose={close} />}
      {panel === 'delete' && <DeleteAccountPanel onClose={close} onDeleted={() => window.location.assign('/')} />}
      {panel === 'pin' && <PinPanel username={account?.username ?? ''} onClose={close} />}
      <ConfirmDialog
        open={confirmLogout}
        title="Déconnecter tous les appareils ?"
        confirmLabel="Déconnecter"
        tone="danger"
        busy={revoking}
        onConfirm={() => { void logoutEverywhere() }}
        onCancel={() => setConfirmLogout(false)}
      >
        OpenCoach se ferme partout, y compris ici. Tu te reconnectes avec ton identifiant et ton code PIN.
      </ConfirmDialog>
    </main>
  )
}
