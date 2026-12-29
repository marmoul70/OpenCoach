import { afterEach, describe, expect, it, vi } from 'vitest'

import { JOB_EVENT, runJob, type JobNotice } from './jobs'

function reply(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

const running = { id: 'j1', kind: 'backup', status: 'running', message: null, result: {}, has_file: false }

describe('tâches de fond', () => {
  afterEach(() => vi.restoreAllMocks())

  it('suit la tâche jusqu’au bout et annonce son début et sa fin', async () => {
    vi.useFakeTimers()
    const notices: JobNotice[] = []
    const listen = (event: Event) => notices.push((event as CustomEvent<JobNotice>).detail)
    window.addEventListener(JOB_EVENT, listen)
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() => reply(running, 202))
      .mockImplementationOnce(() => reply(running))
      .mockImplementationOnce(() => reply({ ...running, status: 'done', result: { filename: 'a.zip' } }))
    const done = runJob('/api/backups', 'Sauvegarde en cours…', 'Échec')
    await vi.runAllTimersAsync()
    const job = await done
    expect(job.result).toEqual({ filename: 'a.zip' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/jobs/j1')
    expect(notices.map(notice => notice.phase)).toEqual(['start', 'end'])
    expect(notices[0].title).toBe('Sauvegarde en cours…')
    window.removeEventListener(JOB_EVENT, listen)
    vi.useRealTimers()
  })

  it('lève le message d’une tâche en échec', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => reply({ ...running, status: 'error', message: 'Le NAS ne répond pas.' }, 202))
    await expect(runJob('/api/backups/export', 'Copie…', 'Échec')).rejects.toThrow('Le NAS ne répond pas.')
  })

  it('lève le refus du serveur au lancement', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => reply({ detail: 'Aucune destination réglée.' }, 409))
    await expect(runJob('/api/backups/export', 'Copie…', 'Échec')).rejects.toThrow('Aucune destination réglée.')
  })
})
