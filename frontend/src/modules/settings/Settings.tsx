/**
 * Page Réglages (`/settings`) : tout l'état d'un coup d'œil. Une tuile par
 * rubrique dit où elle en est ; la toucher ouvre ses réglages dans un panneau
 * latéral (`?section=coros` dans l'adresse, pour y revenir ou y mener depuis
 * ailleurs). Ce qui demande une action est signalé en tête. Comptes, e-mails,
 * tâches, journal et sauvegardes sont dans la page Administration.
 */

import { Activity, AlertTriangle, Bell, CalendarDays, ChevronRight, FileArchive, Link2, Map, MapPin, SunMoon, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { MAP_LAYERS } from '../../core/map/mapLayers'
import { useMapPreferences } from '../../core/map/mapPreferences'
import { useAthleteProfile } from '../../core/profile'

import { AppearanceSection } from './AppearanceSection'
import { CalendarSection } from './CalendarSection'
import { CorosSection } from './CorosSection'
import { IntervalsSection } from './IntervalsSection'
import { LocationWidget } from './LocationWidget'
import { MapsSection } from './MapsSection'
import { NotificationsSection } from './NotificationsSection'
import { StravaArchiveSection } from './StravaArchiveSection'
import {
  alerts as pendingAlerts,
  appearanceTile,
  calendarTile,
  corosTile,
  intervalsTile,
  locationTile,
  mapsTile,
  notificationsTile,
  type SettingsPage,
  type Theme,
  type TileState,
  type Tone,
} from './overview/summaries'
import { useSettingsOverview } from './overview/useSettingsOverview'

interface Section {
  id: SettingsPage
  label: string
  icon: LucideIcon
  description: string
}

const SECTIONS: Record<SettingsPage, Section> = {
  coros: { id: 'coros', label: 'COROS', icon: Activity, description: 'Connexion et import des données de la montre.' },
  intervals: { id: 'intervals', label: 'Intervals.icu', icon: Link2, description: 'Connexion et synchronisation des données.' },
  strava: { id: 'strava', label: 'Import Strava', icon: FileArchive, description: 'Import en lot : archive Strava, fichiers ZIP ou FIT.' },
  notifications: { id: 'notifications', label: 'Notifications', icon: Bell, description: 'Ce téléphone et ce que tu veux recevoir.' },
  calendar: { id: 'calendar', label: 'Agenda des courses', icon: CalendarDays, description: 'Tes courses dans l’agenda du téléphone.' },
  location: { id: 'location', label: 'Localisation', icon: MapPin, description: 'Lieu utilisé pour la météo et le contexte.' },
  maps: { id: 'maps', label: 'Cartes', icon: Map, description: 'Fond de carte par défaut et sentiers balisés.' },
  appearance: { id: 'appearance', label: 'Apparence', icon: SunMoon, description: 'Thème clair, sombre ou automatique.' },
}

const GROUPS: { title: string, ids: SettingsPage[] }[] = [
  { title: 'Connexions', ids: ['coros', 'intervals', 'strava'] },
  { title: 'Au quotidien', ids: ['notifications', 'calendar'] },
  { title: 'Affichage', ids: ['location', 'maps', 'appearance'] },
]

const TONES: Record<Tone, string> = {
  ok: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]',
  warn: 'bg-[#fff1e6] text-[#c2570c] dark:bg-[#c2570c]/15 dark:text-[#f59e5b]',
  off: 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]',
}

function sectionFromLocation(): SettingsPage | null {
  const value = new URLSearchParams(window.location.search).get('section')
  return value && value in SECTIONS ? (value as SettingsPage) : null
}

function setSectionInLocation(section: SettingsPage | null) {
  const url = new URL(window.location.href)
  if (section) url.searchParams.set('section', section)
  else url.searchParams.delete('section')
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
}

function Badge({ label, tone }: { label: string, tone: Tone }) {
  return (
    <span className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold ${TONES[tone]}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

function Tile({ section, state, onOpen }: { section: Section, state: TileState, onOpen: () => void }) {
  const Icon = section.icon
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex min-w-0 flex-col gap-2 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-accent)]"
    >
      <span className="flex w-full items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-[var(--oc-text)]">{section.label}</span>
        {state.badge ? <Badge {...state.badge} /> : <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)] transition group-hover:text-[var(--oc-accent)]" aria-hidden="true" />}
      </span>
      <span className="text-[17px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--oc-text)]">{state.value}</span>
      <span className="text-[13px] leading-snug text-[var(--oc-muted)]">{state.sub}</span>
    </button>
  )
}

export function Settings({ theme, onThemeChange }: { theme: Theme, onThemeChange: (theme: Theme) => void }) {
  const profile = useAthleteProfile()
  const maps = useMapPreferences()
  const { data, reload } = useSettingsOverview()
  const [open, setOpen] = useState<SettingsPage | null>(sectionFromLocation)

  // Retour arrière ou lien interne vers une rubrique : le panneau suit l'adresse.
  useEffect(() => {
    const sync = () => setOpen(sectionFromLocation())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  const show = (section: SettingsPage) => {
    setSectionInLocation(section)
    setOpen(section)
  }
  const close = () => {
    setSectionInLocation(null)
    setOpen(null)
    reload()
  }

  const layer = MAP_LAYERS.find(item => item.key === maps.saved.layer)?.label ?? 'Sentiers'
  const states: Record<SettingsPage, TileState> = {
    coros: corosTile(data.coros),
    intervals: intervalsTile(data.intervals),
    strava: { value: 'Ton historique', sub: 'Archive Strava, ZIP ou FIT, une sortie à la fois' },
    notifications: notificationsTile(data.kinds, data.device),
    calendar: calendarTile(data.feed),
    location: locationTile(profile.location.name),
    maps: mapsTile(layer, maps.saved.marked_trails),
    appearance: appearanceTile(theme),
  }
  const alerts = pendingAlerts(states)

  const content = (id: SettingsPage): ReactNode => {
    switch (id) {
      case 'coros': return <CorosSection />
      case 'intervals': return <IntervalsSection />
      case 'strava': return <StravaArchiveSection />
      case 'notifications': return <NotificationsSection />
      case 'calendar': return <CalendarSection />
      case 'maps': return <MapsSection />
      case 'appearance': return <AppearanceSection theme={theme} onThemeChange={onThemeChange} />
      default: return <LocationWidget location={profile.location} />
    }
  }

  return (
    <main className="mx-auto max-w-[1380px] space-y-5 px-3 py-4 pb-10 sm:px-5 lg:py-[18px]">
      <header>
        <p className="oc-page-eyebrow">Configuration</p>
        <h1 className="oc-page-title">Réglages</h1>
      </header>

      {alerts.map(alert => (
        <section key={alert.page} role="status" className="flex items-center gap-3 rounded-[14px] border border-[#f6d3b8] bg-[#fff6ef] p-3.5 dark:border-[#c2570c]/40 dark:bg-[#c2570c]/10 sm:p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#c2570c] dark:text-[#f59e5b]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-[var(--oc-text)]">{alert.title}</p>
            <p className="text-[14px] text-[var(--oc-muted)]">{alert.text}</p>
          </div>
          <button type="button" onClick={() => show(alert.page)} className="h-9 shrink-0 rounded-full bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]">
            {alert.action}
          </button>
        </section>
      ))}

      {GROUPS.map(group => (
        <section key={group.title} aria-label={group.title}>
          <h2 className="mb-2 px-0.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--oc-muted)]">{group.title}</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.ids.map(id => <Tile key={id} section={SECTIONS[id]} state={states[id]} onOpen={() => show(id)} />)}
          </div>
        </section>
      ))}

      {open && (
        <PagePanel eyebrow="Réglages" title={SECTIONS[open].label} onClose={close}>
          <p className="mb-4 text-[14px] text-[var(--oc-muted)]">{SECTIONS[open].description}</p>
          {content(open)}
        </PagePanel>
      )}
    </main>
  )
}
