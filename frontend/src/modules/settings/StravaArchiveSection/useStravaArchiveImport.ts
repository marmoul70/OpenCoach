/** Import d'une archive Strava : lecture du ZIP puis envoi des sorties une par une. */

import { useRef, useState } from 'react'

import { importArchiveActivity } from '../../../core/activities/api'
import { listZipEntries, readZipEntry } from '../../../core/zip/zipReader'
import {
  archiveActivities,
  findActivitiesCsv,
  MAX_ACTIVITY_BYTES,
  type ArchiveActivity,
} from './stravaArchive'

export interface ArchiveProgress {
  done: number
  created: number
  existing: number
  failed: { fileName: string; message: string }[]
}

const EMPTY: ArchiveProgress = { done: 0, created: 0, existing: 0, failed: [] }

export function useStravaArchiveImport() {
  const [archive, setArchive] = useState<File | null>(null)
  const [activities, setActivities] = useState<ArchiveActivity[] | null>(null)
  const [reading, setReading] = useState(false)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [progress, setProgress] = useState<ArchiveProgress>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const stop = useRef(false)

  async function chooseArchive(file: File | undefined) {
    if (!file) return
    setArchive(file)
    setActivities(null)
    setFinished(false)
    setProgress(EMPTY)
    setError(null)
    setReading(true)
    try {
      const entries = await listZipEntries(file)
      const csvEntry = findActivitiesCsv(entries)
      const csv = csvEntry ? new TextDecoder().decode(await readZipEntry(file, csvEntry)) : null
      const found = archiveActivities(entries, csv)
      setActivities(found)
      if (found.length === 0) setError('Aucune sortie (FIT, GPX ou TCX) dans cette archive.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Archive illisible.')
    } finally {
      setReading(false)
    }
  }

  async function runImport() {
    if (!archive || !activities) return
    stop.current = false
    setRunning(true)
    setFinished(false)
    const current: ArchiveProgress = { done: 0, created: 0, existing: 0, failed: [] }
    setProgress({ ...current })
    for (const activity of activities) {
      if (stop.current) break
      try {
        if (activity.entry.compressedSize > MAX_ACTIVITY_BYTES) throw new Error('Fichier trop volumineux.')
        const content = await readZipEntry(archive, activity.entry)
        const result = await importArchiveActivity(content, activity.fileName, activity)
        if (result.created) current.created += 1
        else current.existing += 1
      } catch (reason) {
        current.failed.push({
          fileName: activity.name || activity.fileName,
          message: reason instanceof Error ? reason.message : 'Erreur inconnue.',
        })
      }
      current.done += 1
      setProgress({ ...current, failed: [...current.failed] })
    }
    setRunning(false)
    setFinished(true)
  }

  return {
    archive,
    activities,
    reading,
    running,
    finished,
    progress,
    error,
    chooseArchive,
    runImport,
    stopImport: () => { stop.current = true },
  }
}
