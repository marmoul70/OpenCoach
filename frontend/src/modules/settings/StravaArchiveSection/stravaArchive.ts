/**
 * Archive Strava (« Télécharger vos données ») : liste des sorties à
 * importer, avec leur nom et leur type lus dans activities.csv.
 */

import type { ZipEntry } from '../../../core/zip/zipReader'

export interface ArchiveActivity {
  entry: ZipEntry
  fileName: string
  name?: string
  sport?: string
}

const ACTIVITY_FILE = /^(?:.*\/)?activities\/[^/]+\.(?:fit|gpx|tcx)(?:\.gz)?$/i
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

export function archiveActivities(entries: ZipEntry[], csv: string | null): ArchiveActivity[] {
  const metadata = csv ? activityMetadata(csv) : new Map()
  return entries
    .filter(entry => ACTIVITY_FILE.test(entry.name))
    .map(entry => {
      const fileName = entry.name.split('/').pop()!
      return { entry, fileName, ...metadata.get(fileName.toLowerCase()) }
    })
}

export function findActivitiesCsv(entries: ZipEntry[]): ZipEntry | undefined {
  return entries.find(entry => /(?:^|\/)activities\.csv$/i.test(entry.name))
}
