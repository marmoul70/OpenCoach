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

const toast = vi.fn(() => 'toast-1')
const dismissToast = vi.fn()

vi.mock('../../components/ui/ToastProvider', () => ({
  useToast: () => ({ toast, dismissToast }),
}))

vi.mock('../../core/integrations', async importOriginal => ({
  ...await importOriginal<typeof import('../../core/integrations')>(),
  fetchIntervalsConnection: vi.fn(),
  saveIntervalsConnection: vi.fn(),
  testIntervalsConnection: vi.fn(),
  testSavedIntervalsConnection: vi.fn(),
  syncIntervals: vi.fn(),
  startInitialSync: vi.fn(),
  fetchInitialSyncStatus: vi.fn(),
}))

import * as api from '../../core/integrations'
import type {
  IntervalsConnection,
} from '../../core/integrations'
import {
  IntervalsSection,
} from './IntervalsSection'


const CONNECTED: IntervalsConnection = {
  provider: 'intervals',
  configured: true,
  enabled: true,
  athlete_id: 'i123456',
  api_key_configured: true,
  web_cookie_configured: false,
  web_cookie_hint: null,
  last_synced_at: '2026-12-03T08:00:00Z',
}


async function openConfiguration() {
  fireEvent.click(
    await screen.findByRole('button', { name: /Configuration/ }),
  )
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), {
    target: { value },
  })
}

function button(name: RegExp | string) {
  return screen.getByRole('button', { name }) as HTMLButtonElement
}


describe('IntervalsSection', () => {
  beforeEach(() => {
    toast.mockClear()
    dismissToast.mockClear()
    vi.mocked(api.fetchIntervalsConnection).mockResolvedValue(CONNECTED)
  })

  afterEach(() => {
    cleanup()
  })

  it('affiche la connexion active', async () => {
    render(<IntervalsSection />)

    expect(await screen.findByText('i123456')).toBeTruthy()
    expect(screen.getByText('Configurée')).toBeTruthy()
    expect(screen.getByText('Actif')).toBeTruthy()
    expect(button(/Synchroniser/).disabled).toBe(false)
  })

  it('indique une intégration non configurée', async () => {
    vi.mocked(api.fetchIntervalsConnection).mockResolvedValue({
      ...CONNECTED,
      configured: false,
      athlete_id: null,
      api_key_configured: false,
      last_synced_at: null,
    })

    render(<IntervalsSection />)

    expect(await screen.findByText('Non configuré')).toBeTruthy()
    expect(screen.getByText('Absente')).toBeTruthy()
    expect(screen.getByText('Aucune synchronisation')).toBeTruthy()
    expect(button(/Synchroniser/).disabled).toBe(true)
  })

  it('exige l’identifiant athlète avant le test', async () => {
    render(<IntervalsSection />)
    await openConfiguration()

    type('Athlete ID', '  ')
    fireEvent.click(button('Tester'))

    expect(
      await screen.findByText("L'identifiant athlète est obligatoire."),
    ).toBeTruthy()
    expect(button('Enregistrer').disabled).toBe(true)
    expect(api.testIntervalsConnection).not.toHaveBeenCalled()
  })

  it('teste puis enregistre une nouvelle clé', async () => {
    vi.mocked(api.testIntervalsConnection).mockResolvedValue({} as never)
    vi.mocked(api.saveIntervalsConnection).mockResolvedValue(CONNECTED)

    render(<IntervalsSection />)
    await openConfiguration()

    type('API Key', ' nouvelle-cle ')
    expect(button('Enregistrer').disabled).toBe(true)

    fireEvent.click(button('Tester'))
    expect(
      await screen.findByText('Connexion testée avec succès.'),
    ).toBeTruthy()
    expect(api.testIntervalsConnection).toHaveBeenCalledWith(
      'i123456',
      'nouvelle-cle',
      '',
    )

    fireEvent.click(button('Enregistrer'))

    expect(
      await screen.findByText('Configuration enregistrée.'),
    ).toBeTruthy()
    expect(api.saveIntervalsConnection).toHaveBeenCalledWith({
      athlete_id: 'i123456',
      api_key: 'nouvelle-cle',
      web_cookie: null,
      enabled: true,
    })
    expect(api.startInitialSync).not.toHaveBeenCalled()
  })

  it('lance l’import initial au premier enregistrement', async () => {
    vi.mocked(api.fetchIntervalsConnection).mockResolvedValue({
      ...CONNECTED,
      last_synced_at: null,
    })
    vi.mocked(api.testSavedIntervalsConnection).mockResolvedValue({} as never)
    vi.mocked(api.saveIntervalsConnection).mockResolvedValue({
      ...CONNECTED,
      last_synced_at: null,
    })
    vi.mocked(api.startInitialSync).mockResolvedValue({ job_id: 'job-1' } as never)
    vi.mocked(api.fetchInitialSyncStatus).mockResolvedValue({
      status: 'success',
      synced_activities: 12,
      synced_wellness_days: 30,
      days: 90,
    } as never)

    render(<IntervalsSection />)
    await openConfiguration()

    fireEvent.click(button('Tester'))
    await screen.findByText('Connexion testée avec succès.')
    fireEvent.click(button('Enregistrer'))

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          title: 'Historique chargé',
          message: '12 activité(s) · 30 jour(s) Wellness · 90 jours importés',
        }),
      ),
    )
    expect(api.fetchInitialSyncStatus).toHaveBeenCalledWith('job-1')
    expect(dismissToast).toHaveBeenCalledWith('toast-1')
  })

  it('synchronise les 7 derniers jours', async () => {
    vi.mocked(api.syncIntervals).mockResolvedValue({
      synced_at: '2026-12-03T09:00:00Z',
      synced_activities: 2,
      synced_wellness_days: 7,
    } as never)

    render(<IntervalsSection />)
    fireEvent.click(await screen.findByRole('button', { name: /Synchroniser/ }))

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'info',
          message: '2 activité(s) · 7 jour(s) Wellness',
        }),
      ),
    )
    expect(api.syncIntervals).toHaveBeenCalledWith(7)
  })

  it('annule la modification et restaure les valeurs', async () => {
    render(<IntervalsSection />)
    await openConfiguration()

    type('Athlete ID', 'i999')
    fireEvent.click(button('Annuler'))

    expect(await screen.findByText('i123456')).toBeTruthy()
    await openConfiguration()
    expect(
      (screen.getByLabelText('Athlete ID') as HTMLInputElement).value,
    ).toBe('i123456')
  })
})
