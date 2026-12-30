/**
 * Écran de bienvenue, à la première connexion sur un appareil : installer OpenCoach
 * comme une application, puis activer les notifications. Les étapes déjà faites sont
 * sautées ; « Plus tard » ferme pour de bon (Documentation permet de le rouvrir).
 */

import { BellRing, BookOpenText, CalendarClock, Download, Share, Smartphone, SquarePlus, Sun, X } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { Logo } from '../../components/brand/Logo'
import { openPath } from '../widgets/openPath'
import { useInstallPrompt } from './installPrompt'
import { isSubscribed, notificationsSupported, subscribeThisDevice } from './pushSubscribe'
import {
  isAndroid, isInstalled, isIos, markWelcomeDone, nothingToDo, OPEN_WELCOME_EVENT, welcomeDone, welcomeSteps,
  type DeviceState, type WelcomeStep,
} from './welcome'

const PRIMARY = 'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[16px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-[var(--oc-accent-solid-hover)] enabled:active:scale-[0.96] disabled:opacity-60'
const SECONDARY = 'oc-tap min-h-11 w-full rounded-full px-5 text-[15px] font-semibold text-[var(--oc-text-secondary)] hover:text-[var(--oc-text)]'

async function readDevice(canPrompt: boolean): Promise<DeviceState> {
  const supported = notificationsSupported()
  return {
    installed: isInstalled(),
    canPrompt,
    ios: isIos(),
    android: isAndroid(),
    notificationsSupported: supported,
    notificationsOn: await isSubscribed(),
    notificationsDenied: supported && Notification.permission === 'denied',
  }
}

export function WelcomeGuide() {
  const install = useInstallPrompt()
  const [device, setDevice] = useState<DeviceState | null>(null)
  const [steps, setSteps] = useState<WelcomeStep[] | null>(null)
  const [index, setIndex] = useState(0)

  const open = useCallback(async (force: boolean) => {
    const state = await readDevice(install !== null)
    if (!force && (welcomeDone() || nothingToDo(state))) return
    setDevice(state)
    setSteps(welcomeSteps(state))
    setIndex(0)
  }, [install])

  // Première connexion sur cet appareil : un court délai laisse la page se poser.
  useEffect(() => {
    const timer = window.setTimeout(() => { void open(false) }, 800)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    const reopen = () => { void open(true) }
    window.addEventListener(OPEN_WELCOME_EVENT, reopen)
    return () => window.removeEventListener(OPEN_WELCOME_EVENT, reopen)
  }, [open])

  const close = useCallback(() => {
    markWelcomeDone()
    setSteps(null)
  }, [])

  useEffect(() => {
    if (!steps) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [steps, close])

  if (!steps || !device) return null
  const step = steps[index]
  const next = () => (index + 1 < steps.length ? setIndex(index + 1) : close())

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="oc-welcome-title"
      className="fixed inset-0 z-[95] flex overflow-y-auto bg-[var(--oc-page)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]"
    >
      <button type="button" onClick={close} aria-label="Fermer" className="fixed right-3 top-[max(0.75rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full text-[var(--oc-muted)] hover:bg-[var(--oc-surface-hover)]">
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="m-auto w-full max-w-[440px] pt-12">
        <div className="flex items-center gap-3">
          <Logo className="h-10 w-10" />
          <p className="text-[15px] font-semibold text-[var(--oc-text-secondary)]">Bienvenue sur OpenCoach</p>
        </div>
        {steps.length > 1 && (
          <ol className="mt-6 flex gap-1.5" aria-label={`Étape ${index + 1} sur ${steps.length}`}>
            {steps.map((item, position) => (
              <li key={item} className="h-1.5 flex-1 rounded-full" style={{ background: position <= index ? 'var(--oc-accent)' : 'var(--oc-border)' }} />
            ))}
          </ol>
        )}
        <div className="mt-6">
          {step === 'install' && <InstallStep device={device} install={install} onNext={next} />}
          {step === 'notifications' && <NotificationsStep device={device} onNext={next} />}
          {step === 'ready' && <ReadyStep onClose={close} />}
        </div>
        {step !== 'ready' && (
          <button type="button" onClick={close} className={`${SECONDARY} mt-2`}>Plus tard</button>
        )}
      </div>
    </div>
  )
}

function Title({ icon, children }: { icon: ReactNode, children: ReactNode }) {
  return (
    <div>
      <span className="grid h-14 w-14 place-items-center rounded-[16px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">{icon}</span>
      <h1 id="oc-welcome-title" className="mt-4 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--oc-text)]">{children}</h1>
    </div>
  )
}

function Gesture({ number, children }: { number: number, children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3.5">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--oc-accent-solid)] text-[14px] font-bold text-white">{number}</span>
      <span className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[15px] text-[var(--oc-text)]">{children}</span>
    </li>
  )
}

function InstallStep({ device, install, onNext }: { device: DeviceState, install: (() => Promise<void>) | null, onNext: () => void }) {
  return (
    <section>
      <Title icon={<Smartphone className="h-7 w-7" aria-hidden="true" />}>Installe l’application</Title>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--oc-text-secondary)]">
        OpenCoach s’ouvre alors en plein écran depuis son icône, comme une vraie appli.
        {device.ios && ' Sur iPhone, c’est aussi la seule façon de recevoir les notifications.'}
      </p>
      {install ? (
        <button type="button" onClick={() => { void install().then(onNext) }} className={`${PRIMARY} mt-6`}>
          <Download className="h-5 w-5" aria-hidden="true" /> Installer OpenCoach
        </button>
      ) : device.ios ? (
        <>
          <ol className="mt-5 space-y-2">
            <Gesture number={1}>Dans Safari, touche <Share className="h-5 w-5 text-[var(--oc-accent)]" aria-label="Partager" /> en bas de l’écran.</Gesture>
            <Gesture number={2}>Choisis <SquarePlus className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" /> « Sur l’écran d’accueil ».</Gesture>
            <Gesture number={3}>Touche « Ajouter », puis ouvre OpenCoach depuis sa nouvelle icône.</Gesture>
          </ol>
          <button type="button" onClick={onNext} className={`${PRIMARY} mt-6`}>J’ai compris</button>
        </>
      ) : (
        <>
          <ol className="mt-5 space-y-2">
            <Gesture number={1}>Ouvre le menu du navigateur (⋮ en haut à droite).</Gesture>
            <Gesture number={2}>Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</Gesture>
          </ol>
          <button type="button" onClick={onNext} className={`${PRIMARY} mt-6`}>J’ai compris</button>
        </>
      )}
    </section>
  )
}

function NotificationsStep({ device, onNext }: { device: DeviceState, onNext: () => void }) {
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<'denied' | 'error' | null>(device.notificationsDenied ? 'denied' : null)
  const iosBrowser = device.ios && !device.installed

  async function enable() {
    setBusy(true)
    try {
      const permission = await subscribeThisDevice()
      if (permission === 'granted') onNext()
      else setAnswer('denied')
    } catch {
      setAnswer('error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <Title icon={<BellRing className="h-7 w-7" aria-hidden="true" />}>Active les notifications</Title>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--oc-text-secondary)]">Ton coach te prévient au bon moment, sans que tu aies à ouvrir l’appli.</p>
      <ul className="mt-5 space-y-2.5 text-[15px] text-[var(--oc-text)]">
        <li className="flex items-center gap-3"><CalendarClock className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />La séance du lendemain, la veille à 20 h</li>
        <li className="flex items-center gap-3"><Sun className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />Le briefing du matin et le rappel du ressenti</li>
        <li className="flex items-center gap-3"><BellRing className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />Tes rappels, la météo et les alertes de matériel</li>
      </ul>
      <p className="mt-4 text-[13px] text-[var(--oc-muted)]">Tu choisis ensuite chaque type de message dans Réglages → Notifications.</p>
      {iosBrowser ? (
        <>
          <p className="mt-5 rounded-[14px] bg-[var(--oc-accent-soft)] p-3.5 text-[15px] text-[var(--oc-text)]">
            Sur iPhone, Apple ne les permet qu’à l’application installée. Ouvre OpenCoach depuis son icône : cet écran te proposera de les activer.
          </p>
          <button type="button" onClick={onNext} className={`${PRIMARY} mt-5`}>Continuer</button>
        </>
      ) : answer === 'denied' ? (
        <>
          <p className="mt-5 rounded-[14px] bg-[var(--oc-accent-soft)] p-3.5 text-[15px] text-[var(--oc-text)]">
            Les notifications sont bloquées sur cet appareil. Autorise-les dans les réglages du téléphone (ou du navigateur) pour OpenCoach, puis reviens ici.
          </p>
          <button type="button" onClick={onNext} className={`${PRIMARY} mt-5`}>Continuer</button>
        </>
      ) : (
        <>
          {answer === 'error' && <p className="mt-5 text-[15px] text-[var(--oc-text)]">L’activation n’a pas marché. Réessaie, ou plus tard dans Réglages → Notifications.</p>}
          <button type="button" disabled={busy} onClick={() => void enable()} className={`${PRIMARY} mt-5`}>
            <BellRing className="h-5 w-5" aria-hidden="true" /> {busy ? 'Activation…' : 'Activer les notifications'}
          </button>
        </>
      )}
    </section>
  )
}

function ReadyStep({ onClose }: { onClose: () => void }) {
  return (
    <section>
      <Title icon={<BookOpenText className="h-7 w-7" aria-hidden="true" />}>Une documentation complète</Title>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--oc-text-secondary)]">
        Chaque page d’OpenCoach y est expliquée : à quoi elle sert, ce que tu vois, comment faire. « Bien démarrer » te guide pour tes premiers réglages.
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-[var(--oc-text-secondary)]">
        Tu la retrouves à tout moment dans le menu et le panneau de ton profil.
      </p>
      <button type="button" onClick={() => { onClose(); openPath('/help?section=start') }} className={`${PRIMARY} mt-6`}>
        <BookOpenText className="h-5 w-5" aria-hidden="true" /> Ouvrir la documentation
      </button>
      <button type="button" onClick={onClose} className={`${SECONDARY} mt-2`}>Commencer</button>
    </section>
  )
}
