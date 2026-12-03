import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const toast = vi.fn()

vi.mock('../../components/ui/ToastProvider', () => ({
  useToast: () => ({ toast }),
}))

vi.mock('../pwa/pushApi', async importOriginal => ({
  ...await importOriginal<typeof import('../pwa/pushApi')>(),
  deletePushDevice: vi.fn(),
  deletePushSubscription: vi.fn(),
  fetchPushDevices: vi.fn(),
  fetchPushPreferences: vi.fn(),
  fetchPushPublicKey: vi.fn(),
  savePushSubscription: vi.fn(),
  updatePushPreferences: vi.fn(),
}))

import * as api from '../pwa/pushApi'
import type {
  PushDevice,
} from '../pwa/pushApi'
import {
  NotificationsSection,
} from './NotificationsSection'


const ENDPOINT = 'https://push.example/abc'

const DEVICES: PushDevice[] = [
  {
    id: 'd1',
    device_name: 'iPhone de test',
    browser: 'Safari',
    current: true,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    badge_count: 0,
  },
  {
    id: 'd2',
    device_name: 'Ancien PC',
    browser: 'Firefox',
    current: false,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-10-02T10:00:00Z',
    badge_count: 0,
  },
]


/** Installe un faux environnement Push (service worker + permission). */
function installPush(
  permission: NotificationPermission,
  subscribed: boolean,
) {
  const unsubscribe = vi.fn(async () => true)
  const subscription = subscribed
    ? { endpoint: ENDPOINT, unsubscribe }
    : null

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      ready: Promise.resolve({
        pushManager: {
          getSubscription: vi.fn(async () => subscription),
          subscribe: vi.fn(),
        },
      }),
    },
  })
  vi.stubGlobal('PushManager', function PushManager() {})
  vi.stubGlobal('Notification', { permission, requestPermission: vi.fn() })

  return { unsubscribe }
}


describe('NotificationsSection', () => {
  beforeEach(() => {
    toast.mockReset()
    vi.mocked(api.fetchPushDevices).mockResolvedValue(DEVICES)
    vi.mocked(api.fetchPushPreferences).mockResolvedValue({
      systemEnabled: true,
      syncErrors: true,
      backupErrors: false,
      trainingReminder: false,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'serviceWorker')
  })

  it('signale un appareil sans support Push', async () => {
    render(<NotificationsSection />)

    expect(
      await screen.findByText(/ne sont pas disponibles/),
    ).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: /Activer/ }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('signale des notifications bloquées', async () => {
    installPush('denied', false)

    render(<NotificationsSection />)

    expect(await screen.findByText(/sont bloquées/)).toBeTruthy()
  })

  it('affiche les appareils et les préférences quand l’abonnement existe', async () => {
    installPush('granted', true)

    render(<NotificationsSection />)

    expect(await screen.findByText('iPhone de test')).toBeTruthy()
    expect(screen.getByText('Ancien PC')).toBeTruthy()
    expect(api.fetchPushDevices).toHaveBeenCalledWith(ENDPOINT)

    const switches = screen.getAllByRole('switch')
    expect(switches.map(s => s.getAttribute('aria-checked'))).toEqual(
      ['false', 'true', 'true', 'false'],
    )
  })

  it('enregistre une préférence et la rétablit en cas d’échec', async () => {
    installPush('granted', true)
    vi.mocked(api.updatePushPreferences)
      .mockResolvedValueOnce(undefined as never)
      .mockRejectedValueOnce(new Error('Réseau coupé'))

    render(<NotificationsSection />)
    await screen.findByText('iPhone de test')

    fireEvent.click(screen.getAllByRole('switch')[0])

    await waitFor(() =>
      expect(api.updatePushPreferences).toHaveBeenCalledWith(
        ENDPOINT,
        expect.objectContaining({ trainingReminder: true }),
      ),
    )
    expect(screen.getAllByRole('switch')[0].getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getAllByRole('switch')[0])

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', message: 'Réseau coupé' }),
      ),
    )
    expect(screen.getAllByRole('switch')[0].getAttribute('aria-checked')).toBe('true')
  })

  it('supprime un autre appareil après confirmation', async () => {
    installPush('granted', true)
    vi.mocked(api.deletePushDevice).mockResolvedValue(undefined as never)

    render(<NotificationsSection />)
    await screen.findByText('Ancien PC')

    fireEvent.click(screen.getByRole('button', { name: /Supprimer Ancien PC/ }))
    expect(await screen.findByText('Supprimer cet appareil ?')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /^Supprimer$/ }))

    await waitFor(() =>
      expect(api.deletePushDevice).toHaveBeenCalledWith('d2'),
    )
    await waitFor(() =>
      expect(screen.queryByText('Ancien PC')).toBeNull(),
    )
    expect(screen.getByText('iPhone de test')).toBeTruthy()
  })

  it('désactive les notifications de cet appareil', async () => {
    const { unsubscribe } = installPush('granted', true)
    vi.mocked(api.deletePushSubscription).mockResolvedValue(undefined as never)

    render(<NotificationsSection />)
    await screen.findByText('iPhone de test')

    fireEvent.click(screen.getByRole('button', { name: /Désactiver/ }))

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Notifications désactivées' }),
      ),
    )
    expect(api.deletePushSubscription).toHaveBeenCalledWith(ENDPOINT)
    expect(unsubscribe).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Activer/ })).toBeTruthy()
  })
})
