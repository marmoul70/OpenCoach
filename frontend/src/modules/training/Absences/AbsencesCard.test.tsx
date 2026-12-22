import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../../components/ui/ToastProvider'
import { AbsencesCard, AbsenceForm } from './AbsencesCard'
import { modeText, periodText, savedText } from './absenceText'

afterEach(() => vi.restoreAllMocks())

describe('absenceText', () => {
  it('écrit la période et le mode', () => {
    expect(periodText({ start_date: '2030-08-05', end_date: '2030-08-11' })).toMatch(/^du lun\. 5 au dim\. 11 août$/)
    expect(modeText({ limited_minutes: null })).toBe('Pas d’entraînement')
    expect(modeText({ limited_minutes: 30 })).toBe('30 min par jour au plus')
  })

  it('signale les séances déjà sur la montre', () => {
    const message = savedText({
      id: 'a', start_date: '2030-08-05', end_date: '2030-08-11', kind: 'travel', limited_minutes: null, note: null,
      cancelled: 2, remove_from_watch: [{ date: '2030-08-06', title: 'Seuil' }],
    })
    expect(message.text).toContain('2 séances annulées')
    expect(message.watch).toContain('Seuil')
  })
})

describe('AbsenceForm', () => {
  it('envoie un peu de temps par jour quand on le choisit', () => {
    const onSave = vi.fn()
    render(<AbsenceForm absence={null} busy={false} error={null} onSave={onSave} onCancel={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Un peu de temps' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kind: 'travel', limited_minutes: 45 }))
  })
})

describe('AbsencesCard', () => {
  it('liste les absences à venir', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify([
      { id: 'a', start_date: '2030-08-05', end_date: '2030-08-11', kind: 'travel', limited_minutes: null, note: 'Mer' },
    ]), { status: 200 }))
    render(<ToastProvider><AbsencesCard onChanged={() => {}} /></ToastProvider>)
    await waitFor(() => expect(screen.getByText(/du lun\. 5 au dim\. 11 août/)).toBeTruthy())
    expect(screen.getByText(/Voyage ou vacances · Pas d’entraînement · Mer/)).toBeTruthy()
  })
})
