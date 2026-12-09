import { describe, expect, it } from 'vitest'

import { buildStoredZip } from './testZip'
import { listZipEntries, readZipEntry } from './zipReader'

describe('zipReader', () => {
  it('liste et extrait les fichiers', async () => {
    const zip = buildStoredZip({ 'activities.csv': 'a,b\n1,2\n', 'activities/1.gpx': '<gpx/>' })
    const entries = await listZipEntries(zip)
    expect(entries.map(entry => entry.name)).toEqual(['activities.csv', 'activities/1.gpx'])
    const content = await readZipEntry(zip, entries[1])
    expect(new TextDecoder().decode(content)).toBe('<gpx/>')
  })

  it('refuse un fichier qui n’est pas un ZIP', async () => {
    await expect(listZipEntries(new Blob(['pas une archive']))).rejects.toThrow('archive ZIP')
  })
})
