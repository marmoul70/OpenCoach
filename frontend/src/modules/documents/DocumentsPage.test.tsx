import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'

import { DocumentsPage } from './DocumentsPage'
import { telHref, validityText } from './documentText'

const documents = {
  identity: { kind: 'identity', label: 'Passeport', fields: { doc_type: 'passport', number: '12AB34567' }, expires_on: '2030-05-01', status: 'valid', files: [{ side: 'front', file_name: 'recto.jpg', content_type: 'image/jpeg', size_bytes: 200_000 }] },
  licence: null,
  emergency: { kind: 'emergency', label: 'Personne à prévenir', fields: { name: 'Alex Martin', relation: 'Ami', phone: '06 00 00 00 00', blood_type: 'O+' }, expires_on: null, status: 'unknown', files: [] },
  identity_types: { id_card: 'Carte d’identité', passport: 'Passeport' },
}

const proofs = ['Marque Rapide', 'Frontale', 'Gilet', 'Bâtons'].map((label, index) => ({
  id: `p${index}`, kind: 'gear', ref_id: `g${index}`, label, deleted: index === 1, purchased_on: index ? null : '2026-11-03',
  file_name: 'ticket.pdf', content_type: 'application/pdf', size_bytes: 200_000, uploaded_at: '2026-12-01T10:00:00',
}))

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('Mes documents', () => {
  it('affiche les documents, numéros à copier et actions dans un menu', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => (String(url).includes('/api/documents') ? documents : String(url).includes('/proofs') ? proofs : null) })))
    render(<ToastProvider><DocumentsPage /></ToastProvider>)
    expect(await screen.findByText('12AB34567')).toBeTruthy()
    expect(screen.getByText('Valable jusqu’au 1er mai 2030')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Appeler Alex Martin/ }).getAttribute('href')).toBe('tel:0600000000')
    expect(screen.getByText('O+')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Voir le recto' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Ajouter le verso' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Options : Passeport' })).toBeTruthy()
    // Licence absente : bouton d'ajout.
    expect(screen.getAllByRole('button', { name: /^(Ajouter|Remplir les informations)$/ }).length).toBeGreaterThan(0)
  })

  it('range les factures du matériel : trois visibles, toutes dans un panneau', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => (String(url).includes('/api/documents') ? documents : String(url).includes('/proofs') ? proofs : null) })))
    render(<ToastProvider><DocumentsPage /></ToastProvider>)
    const row = await screen.findByRole('button', { name: 'Voir la facture : Marque Rapide' })
    expect(row.textContent).toContain('Acheté le 3 novembre 2026 · PDF · 195 Ko')
    expect(screen.getByRole('button', { name: 'Voir la facture : Frontale' }).textContent).toContain('objet supprimé')
    expect(screen.queryByText('Bâtons')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 4 factures' }))
    expect(screen.getByText('Bâtons')).toBeTruthy()
  })

  it('textes purs', () => {
    expect(telHref('+33 6 00-00')).toBe('tel:+3360000')
    expect(validityText({ ...documents.identity, status: 'expired', expires_on: '2026-01-02' } as never)).toBe('Expirée depuis le 2 janvier 2026')
  })
})
