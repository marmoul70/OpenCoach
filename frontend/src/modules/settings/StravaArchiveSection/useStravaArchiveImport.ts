/** Import en lot : lecture des ZIP (Strava ou autres) puis envoi des sorties une par une. */

import { useRef, useState } from 'react'

import { importArchiveActivity } from '../../../core/activities/api'
import { listZipEntries, readBlob, readZipEntry } from '../../../core/zip/zipReader'
import {
  archiveActivities,
  findActivitiesCsv,
  isActivityFile,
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
  const [sources, setSources] = useState<string[]>([])
  const [activities, setActivities] = useState<ArchiveActivity[] | null>(null)
  const [reading, setReading] = useState(false)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [progress, setProgress] = useState<ArchiveProgress>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const stop = useRef(false)

  /** ZIP (Strava ou autre) et fichiers de sortie déposés tels quels. */
  async function chooseFiles(files: FileList | File[] | null | undefined) {
    const list = Array.from(files ?? [])
    if (list.length === 0) return
    setSources(list.map(file => file.name))
    setActivities(null)
    setFinished(false)
    setProgress(EMPTY)
    setError(null)
    setReading(true)
    const found: ArchiveActivity[] = []
    const problems: string[] = []
    for (const file of list) {
      try {
        if (/\.zip$/i.test(file.name)) {
          const entries = await listZipEntries(file)
          const csvEntry = findActivitiesCsv(entries)
          const csv = csvEntry ? new TextDecoder().decode(await readZipEntry(file, csvEntry)) : null
          found.push(...archiveActivities(file, entries, csv))
        } else if (isActivityFile(file.name)) {
          found.push({ source: file, size: file.size, fileName: file.name })
        } else {
          problems.push(`${file.name} : ni ZIP, ni FIT, GPX ou TCX.`)
        }
      } catch (reason) {
        problems.push(`${file.name} : ${reason instanceof Error ? reason.message : 'illisible.'}`)
      }
    }
    setActivities(found)
    if (problems.length) setError(problems.join(' '))
    else if (found.length === 0) setError('Aucune sortie (FIT, GPX ou TCX) dans ces fichiers.')
    setReading(false)
  }

  async function runImport() {
    if (!activities) return
    stop.current = false
    setRunning(true)
    setFinished(false)
    const current: ArchiveProgress = { done: 0, created: 0, existing: 0, failed: [] }
    setProgress({ ...current })
    for (const activity of activities) {
      if (stop.current) break
      try {
        if (activity.size > MAX_ACTIVITY_BYTES) throw new Error('Fichier trop volumineux.')
        const content = activity.entry
          ? await readZipEntry(activity.source, activity.entry)
          : new Uint8Array(await readBlob(activity.source))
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
    sources,
    activities,
    reading,
    running,
    finished,
    progress,
    error,
    chooseFiles,
    runImport,
    stopImport: () => { stop.current = true },
  }
}
