// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { listZipEntries, readZipEntry } from './zipReader'

// Archive produite par zipfile (Python), compression deflate comme Strava.
const ARCHIVE = 'UEsDBBQAAAAIAFVuiV3q0hIVRAAAAFYAAAAVAAAAZXhwb3J0L2FjdGl2aXRpZXMuY3N2c0wuySzLLKlU8HTRcYSx/RJzUxG8kMqCVB23zJzUPKAwl6FOcH5RSWaqQk5+Xnppqk5QaZ5OIkRpZmqxvqFeekEFFwBQSwMEFAAAAAgAVW6JXT7ykJoQAAAA/wEAABcAAABleHBvcnQvYWN0aXZpdGllcy8xLmdweLNJL6iwqxgFIw7Y6INiHgBQSwECFAMUAAAACABVbold6tISFUQAAABWAAAAFQAAAAAAAAAAAAAAgAEAAAAAZXhwb3J0L2FjdGl2aXRpZXMuY3N2UEsBAhQDFAAAAAgAVW6JXT7ykJoQAAAA/wEAABcAAAAAAAAAAAAAAIABdwAAAGV4cG9ydC9hY3Rpdml0aWVzLzEuZ3B4UEsFBgAAAAACAAIAiAAAALwAAAAAAA=='

describe('zipReader (deflate)', () => {
  it('décompresse les fichiers d’une vraie archive', async () => {
    const zip = new Blob([Uint8Array.from(atob(ARCHIVE), char => char.charCodeAt(0))])
    const entries = await listZipEntries(zip)
    expect(entries.map(entry => [entry.name, entry.method])).toEqual([
      ['export/activities.csv', 8],
      ['export/activities/1.gpx', 8],
    ])
    const gpx = new TextDecoder().decode(await readZipEntry(zip, entries[1]))
    expect(gpx).toBe('<gpx>' + 'x'.repeat(500) + '</gpx>')
  })
})
