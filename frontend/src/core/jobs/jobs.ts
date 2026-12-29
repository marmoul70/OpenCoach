/**
 * Tâches de fond du serveur (export, sauvegarde, copie, e-mail) : l'écran lance la
 * tâche, la suit sans bloquer, puis récupère son résultat ou son fichier.
 *
 * Pendant l'attente, un message « en cours » reste affiché quel que soit l'écran
 * (événement `JOB_EVENT`, écouté par `ToastProvider`) : on peut naviguer ailleurs.
 */

export interface Job {
  id: string
  kind: string
  status: 'running' | 'done' | 'error'
  message: string | null
  result: Record<string, unknown>
  has_file: boolean
}

export const JOB_EVENT = 'opencoach:job'

export interface JobNotice {
  id: string
  phase: 'start' | 'end'
  title?: string
}

const FIRST_POLL_MS = 500
const POLL_MS = 1200
const TIMEOUT_MS = 15 * 60_000

async function detailOf(response: Response, fallback: string): Promise<string> {
  try {
    const payload = await response.json() as { detail?: unknown }
    return typeof payload.detail === 'string' ? payload.detail : fallback
  } catch {
    return fallback
  }
}

function notify(notice: JobNotice): void {
  window.dispatchEvent(new CustomEvent<JobNotice>(JOB_EVENT, { detail: notice }))
}

const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms))

/** Lit l'état d'une tâche. */
export async function fetchJob(id: string): Promise<Job> {
  const response = await fetch(`/api/jobs/${id}`, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(await detailOf(response, 'La tâche n’est plus suivie.'))
  return response.json() as Promise<Job>
}

/**
 * Lance la tâche (`url`, POST), la suit jusqu'au bout et rend la tâche finie.
 * `label` : message affiché pendant l'attente. Une tâche en échec lève son message.
 */
export async function runJob(url: string, label: string, fallback: string): Promise<Job> {
  const response = await fetch(url, { method: 'POST', credentials: 'same-origin' })
  if (!response.ok) throw new Error(await detailOf(response, fallback))
  let job = await response.json() as Job
  const started = Date.now()
  if (job.status === 'running') notify({ id: job.id, phase: 'start', title: label })
  try {
    let delay = FIRST_POLL_MS
    while (job.status === 'running') {
      if (Date.now() - started > TIMEOUT_MS) throw new Error('La tâche dure trop longtemps : réessaie plus tard.')
      await wait(delay)
      delay = POLL_MS
      try {
        job = await fetchJob(job.id)
      } catch (reason) {
        // Réseau coupé un instant : on réessaie au tour suivant.
        if (!navigator.onLine) continue
        throw reason
      }
    }
  } finally {
    notify({ id: job.id, phase: 'end' })
  }
  if (job.status === 'error') throw new Error(job.message ?? fallback)
  return job
}

/** Télécharge le fichier laissé par une tâche finie. */
export async function downloadJobFile(job: Job, fallbackName: string): Promise<void> {
  const response = await fetch(`/api/jobs/${job.id}/file`, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(await detailOf(response, 'Le fichier n’est plus disponible.'))
  const blob = await response.blob()
  const match = /filename="?([^";]+)"?/.exec(response.headers.get('content-disposition') ?? '')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = match ? match[1] : fallbackName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
