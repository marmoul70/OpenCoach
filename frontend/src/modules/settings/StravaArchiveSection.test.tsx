import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildStoredZip } from '../../core/zip/testZip'

const importArchiveActivity = vi.fn()
vi.mock('../../core/activities/api', () => ({
  importArchiveActivity: (...args: unknown[]) => importArchiveActivity(...args),
}))

import { StravaArchiveSection } from './StravaArchiveSection'

describe('StravaArchiveSection', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('lit l’archive et importe les sorties une par une', async () => {
    importArchiveActivity
      .mockResolvedValueOnce({ created: true })
      .mockResolvedValueOnce({ created: false })
      .mockRejectedValueOnce(new Error('Ce fichier n’est pas un GPX lisible.'))
    const zip = buildStoredZip({
      'activities.csv': 'Activity ID,Activity Name,Activity Type,Filename\n1,Footing,Run,activities/1.gpx\n',
      'activities/1.gpx': '<gpx/>',
      'activities/2.fit': 'fit',
      'activities/3.tcx': 'tcx',
      'media/photo.jpg': 'jpg',
    })
    const file = new File([zip], 'export_123.zip', { type: 'application/zip' })

    render(<StravaArchiveSection />)
    fireEvent.change(screen.getByLabelText('Fichiers ZIP ou FIT'), { target: { files: [file] } })
    expect(await screen.findByText('3 sorties trouvées dans export_123.zip')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Importer' }))
    await waitFor(() => expect(screen.getByText(/3 \/ 3/)).toBeTruthy())
    expect(screen.getByText(/1 importée · 1 déjà présente · 1 ignorée/)).toBeTruthy()
    expect(importArchiveActivity).toHaveBeenCalledWith(expect.any(Uint8Array), '1.gpx', expect.objectContaining({ name: 'Footing', sport: 'Run' }))
  })

  it('importe en lot plusieurs ZIP quelconques et des .fit seuls', async () => {
    importArchiveActivity.mockResolvedValue({ created: true })
    const first = new File([buildStoredZip({
      'Garmin/2024/matin.fit': 'a',
      'Garmin/2024/soir.FIT': 'b',
      '__MACOSX/Garmin/._matin.fit': 'x',
      'notes.txt': 'y',
    })], 'garmin.zip')
    const second = new File([buildStoredZip({ 'sortie.fit.gz': 'c' })], 'autre.zip')
    const loose = new File(['d'], 'course.fit')

    render(<StravaArchiveSection />)
    fireEvent.change(screen.getByLabelText('Fichiers ZIP ou FIT'), { target: { files: [first, second, loose] } })
    expect(await screen.findByText(/4 sorties trouvées dans 3 fichiers/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Importer' }))
    await waitFor(() => expect(screen.getByText(/4 \/ 4/)).toBeTruthy())
    expect(importArchiveActivity.mock.calls.map(call => call[1])).toEqual(['matin.fit', 'soir.FIT', 'sortie.fit.gz', 'course.fit'])
  })
})
