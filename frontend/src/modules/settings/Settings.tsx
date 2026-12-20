/**
 * Page Réglages (`/settings`). Comptes, e-mails, tâches, journal et
 * sauvegardes sont dans la page Administration, sur le même modèle.
 */

import {
  Activity,
  Bell,
  CalendarDays,
  FileArchive,
  Link2,
  Map,
  MapPin,
  MessageCircle,
  SunMoon,
} from 'lucide-react'

import { useAthleteProfile } from '../../core/profile'
import { SectionHub, type HubSection } from '../../design-system/components/SectionHub'
import { useCoachIaStatus } from '../coachIa/useCoachIaStatus'

import { AppearanceSection } from './AppearanceSection'
import { CalendarSection } from './CalendarSection'
import { CoachIaSection } from './CoachIaSection'
import { CorosSection } from './CorosSection'
import { IntervalsSection } from './IntervalsSection'
import { LocationWidget } from './LocationWidget'
import { MapsSection } from './MapsSection'
import { NotificationsSection } from './NotificationsSection'
import { StravaArchiveSection } from './StravaArchiveSection'
import type { Theme } from './theme'


type SettingsPage =
  | 'location'
  | 'maps'
  | 'appearance'
  | 'coros'
  | 'intervals'
  | 'strava'
  | 'coachia'
  | 'notifications'
  | 'calendar'


const SECTIONS: HubSection<SettingsPage>[] = [
  { id: 'location', label: 'Localisation', description: 'Lieu utilisé pour la météo et le contexte.', group: 'Général', icon: MapPin },
  { id: 'maps', label: 'Cartes', description: 'Fond de carte par défaut et sentiers balisés.', group: 'Général', icon: Map },
  { id: 'appearance', label: 'Apparence', description: 'Thème clair, sombre ou automatique.', group: 'Général', icon: SunMoon },
  { id: 'coros', label: 'COROS', description: 'Connexion et import des données de la montre.', group: 'Connexions', icon: Activity },
  { id: 'intervals', label: 'Intervals.icu', description: 'Connexion et synchronisation des données.', group: 'Connexions', icon: Link2 },
  { id: 'strava', label: 'Strava', description: 'Import en lot : archive Strava, fichiers ZIP ou FIT.', group: 'Connexions', icon: FileArchive },
  { id: 'coachia', label: 'CoachIA', description: 'Ton compte IA pour discuter avec CoachIA.', group: 'Connexions', icon: MessageCircle },
  { id: 'notifications', label: 'Notifications', description: 'Canaux et préférences de communication.', group: 'Automatisation', icon: Bell },
  { id: 'calendar', label: 'Agenda des courses', description: 'Tes courses dans l’agenda du téléphone.', group: 'Automatisation', icon: CalendarDays },
]


export function Settings({ theme, onThemeChange }: { theme: Theme, onThemeChange: (theme: Theme) => void }) {
  const profile = useAthleteProfile()
  // CoachIA n'apparaît que sur un serveur installé avec `--ia`.
  const coachIa = useCoachIaStatus()
  const sections = coachIa?.installed ? SECTIONS : SECTIONS.filter(section => section.id !== 'coachia')

  return (
    <SectionHub
      eyebrow="Configuration"
      title="Réglages"
      description="Configure les services, automatisations et données OpenCoach."
      sections={sections}
      renderSection={id => {
        switch (id) {
          case 'maps': return <MapsSection />
          case 'appearance': return <AppearanceSection theme={theme} onThemeChange={onThemeChange} />
          case 'coros': return <CorosSection />
          case 'intervals': return <IntervalsSection />
          case 'strava': return <StravaArchiveSection />
          case 'notifications': return <NotificationsSection />
          case 'calendar': return <CalendarSection />
          case 'coachia': return <CoachIaSection />
          default: return <LocationWidget location={profile.location} />
        }
      }}
    />
  )
}
