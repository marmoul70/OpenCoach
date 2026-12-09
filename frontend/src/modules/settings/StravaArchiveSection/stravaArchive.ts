/**
 * Import en lot depuis Strava ou n'importe quels fichiers ZIP : toutes
 * les sorties (FIT, GPX, TCX, éventuellement .gz) trouvées dans les
 * archives, où qu'elles soient. Pour une archive Strava, nom et type
 * sont lus dans activities.csv.
 */

import type { ZipEntry } from '../../../core/zip/zipReader'

export interface ArchiveActivity {
  // Archive ZIP qui contient la sortie, ou le fichier lui-même.
  source: Blob
  entry?: ZipEntry
  size: number
  fileName: string
  name?: string
  sport?: string
}

const ACTIVITY_FILE = /\.(?:fit|gpx|tcx)(?:\.gz)?$/i
// Fichiers parasites des archives créées sur Mac.
const JUNK = /(?:^|\/)(?:__MACOSX\/|\.)/

export function isActivityFile(name: string): boolean {
  return ACTIVITY_FILE.test(name) && !JUNK.test(name)
}
// Au-delà, le serveur refuse le fichier (25 Mo).
export const MAX_ACTIVITY_BYTES = 25 * 1024 * 1024

/** Lecteur CSV minimal : guillemets, virgules et retours à la ligne inclus. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { field += '"'; index += 1 } else quoted = false
      } else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(field); rows.push(row); row = []; field = ''
    } else field += char
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows.filter(cells => cells.some(cell => cell.trim()))
}

function column(header: string[], ...candidates: string[]): number {
  const normalized = header.map(cell => cell.trim().toLowerCase().replace(/^﻿/, ''))
  for (const candidate of candidates) {
    const index = normalized.indexOf(candidate)
    if (index >= 0) return index
  }
  return -1
}

/** Nom et type de chaque fichier de sortie, d'après activities.csv (anglais ou français). */
export function activityMetadata(csv: string): Map<string, { name?: string; sport?: string }> {
  const [header, ...rows] = parseCsv(csv)
  const metadata = new Map<string, { name?: string; sport?: string }>()
  if (!header) return metadata
  const file = column(header, 'filename', 'nom du fichier', 'nom de fichier')
  const name = column(header, 'activity name', "nom de l'activité", 'nom de l’activité')
  const sport = column(header, 'activity type', "type d'activité", 'type d’activité')
  if (file < 0) return metadata
  for (const row of rows) {
    const path = row[file]?.trim()
    if (!path) continue
    metadata.set(path.split('/').pop()!.toLowerCase(), {
      name: name >= 0 ? row[name]?.trim() || undefined : undefined,
      sport: sport >= 0 ? row[sport]?.trim() || undefined : undefined,
    })
  }
  return metadata
}

export function archiveActivities(source: Blob, entries: ZipEntry[], csv: string | null): ArchiveActivity[] {
  const metadata = csv ? activityMetadata(csv) : new Map()
  return entries
    .filter(entry => isActivityFile(entry.name) && !entry.name.endsWith('/'))
    .map(entry => {
      const fileName = entry.name.split('/').pop()!
      return { source, entry, size: entry.compressedSize, fileName, ...metadata.get(fileName.toLowerCase()) }
    })
}

export function findActivitiesCsv(entries: ZipEntry[]): ZipEntry | undefined {
  return entries.find(entry => /(?:^|\/)activities\.csv$/i.test(entry.name))
}
