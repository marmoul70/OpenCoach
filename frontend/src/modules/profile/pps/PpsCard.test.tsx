import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../../components/ui/ToastProvider'

import { PpsCard } from './PpsCard'
import { ppsCountdown, ppsRemaining, type Pps } from './ppsText'

const soon: Pps = {
  number: 'ABC123',
  issued_on: '2026-01-15',
  expires_on: '2027-01-14',
  days_left: 22,
  status: 'soon',
  uncovered_races: [{ id: 'r', name: 'Course du Soir', date: '2027-02-06' }],
  renew_url: 'https://pps.athle.fr/',
  certificate: { file_name: 'pps.pdf', content_type: 'application/pdf', size_bytes: 240_000 },
}

function stub(body: Pps | null) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => body })))
}

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('PpsCard', () => {
  it('sans PPS : explique et propose de l’ajouter', async () => {
    stub(null)
    render(<ToastProvider><PpsCard /></ToastProvider>)
    expect(await screen.findByRole('button', { name: 'Ajouter mon PPS' })).toBeTruthy()
    expect(screen.getByText(/Il coûte 5 €/)).toBeTruthy()
  })

  it('bientôt expiré : date de fin, course non couverte, renouvellement', async () => {
    stub(soon)
    render(<ToastProvider><PpsCard /></ToastProvider>)
    expect(await screen.findByText('Valable jusqu’au 14 janvier 2027')).toBeTruthy()
    expect(screen.getByText('Encore 22 jours')).toBeTruthy()
    expect(screen.getByText('Course du Soir')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Renouveler sur pps.athle.fr/ })).toBeTruthy()
    expect(screen.getByText('ABC123')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copier le numéro du PPS' })).toBeTruthy()
    expect(screen.getByText('pps.pdf')).toBeTruthy()
    // Toutes les actions dans un seul menu.
    screen.getByRole('button', { name: 'Options : Ton PPS' }).click()
    expect(await screen.findByRole('menuitem', { name: /J’ai mon nouveau PPS/ })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: /Télécharger le certificat/ })).toBeTruthy()
  })

  it('copie le numéro', async () => {
    stub(soon)
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<ToastProvider><PpsCard /></ToastProvider>)
    ;(await screen.findByRole('button', { name: 'Copier le numéro du PPS' })).click()
    expect(writeText).toHaveBeenCalledWith('ABC123')
    expect(await screen.findByText('Copié')).toBeTruthy()
  })

  it('sans certificat : bouton pour l’ajouter', async () => {
    stub({ ...soon, certificate: null })
    render(<ToastProvider><PpsCard /></ToastProvider>)
    ;(await screen.findByRole('button', { name: 'Options : Ton PPS' })).click()
    expect(await screen.findByRole('menuitem', { name: /Ajouter le certificat/ })).toBeTruthy()
  })

  it('textes purs', () => {
    expect(ppsCountdown({ ...soon, status: 'expired', days_left: -3 })).toBe('À renouveler')
    expect(ppsRemaining({ ...soon, days_left: -3 })).toBe(0)
    expect(ppsRemaining({ ...soon, issued_on: '2026-12-23', expires_on: '2027-12-22', days_left: 364 })).toBe(1)
  })
})
