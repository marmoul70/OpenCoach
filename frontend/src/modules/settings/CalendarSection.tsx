/**
 * Réglages → Agenda des courses : lien d'abonnement iCalendar à ajouter
 * dans l'agenda du téléphone. Uniquement les courses, pas les séances.
 */

import { useEffect, useState } from 'react'

import { CalendarPlus, Copy, RefreshCw, Trash2 } from 'lucide-react'

import { ActionMenu } from '../../components/ui/ActionMenu'


import {
  createFeed,
  deleteFeed,
  feedUrl,
  fetchFeedPath,
  googleCalendarUrl,
  webcalUrl,
} from './CalendarSection/calendarApi'
import { ErrorText } from '../../components/ui/ErrorText'
import { SkeletonCard } from '../../components/feedback/Skeletons'

const PRIMARY = 'inline-flex items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'
const SECONDARY = 'inline-flex items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'
const CARD = 'space-y-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'

export function CalendarSection() {
  const [path, setPath] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetchFeedPath()
      .then(value => { if (active) setPath(value) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Agenda indisponible.') })
      .finally(() => { if (active) setLoaded(true) })
    return () => { active = false }
  }, [])

  async function run(action: () => Promise<string | null>, message: string) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      setPath(await action())
      setNotice(message)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Action impossible pour le moment.')
    } finally {
      setBusy(false)
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Lien copié.')
    } catch {
      setNotice('Copie impossible : sélectionne le lien à la main.')
    }
  }

  if (!loaded) return <SkeletonCard lines={3} />

  const url = path ? feedUrl(path) : null

  return (
    <div className="space-y-3">
      <section className={CARD}>
        <p className="text-[14px] leading-[1.5] text-[var(--oc-text-secondary)]">
          Tes courses (à venir et de l’année écoulée) apparaissent dans l’agenda de ton téléphone, avec un rappel la
          veille. Les séances d’entraînement n’y sont pas ajoutées. L’agenda se met à jour tout seul, environ deux fois
          par jour.
        </p>

        {!url && (
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => run(createFeed, 'Lien créé.')}>
            <CalendarPlus className="h-4 w-4" /> Créer mon lien d’agenda
          </button>
        )}

        {url && (
          <>
            <label className="block text-[13px] font-medium text-[var(--oc-muted)]">
              Lien d’abonnement (garde-le pour toi : il donne accès à tes courses)
              <input
                readOnly
                value={url}
                onFocus={event => event.currentTarget.select()}
                className="mt-1 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] px-3 py-2 font-mono text-[13px] text-[var(--oc-text)]"
              />
            </label>
            <div className="flex items-center gap-2">
              <a className={PRIMARY} href={webcalUrl(url)}>
                <CalendarPlus className="h-4 w-4" /> Ajouter à l’agenda
              </a>
              <ActionMenu
                ariaLabel="Autres façons d’ajouter l’agenda"
                groups={[{ items: [
                  { key: 'google', label: 'Google Agenda', description: 'Depuis un navigateur, sur Android', icon: <CalendarPlus className="h-4 w-4" aria-hidden="true" />, onSelect: () => { window.open(googleCalendarUrl(url), '_blank', 'noreferrer') } },
                  { key: 'copy', label: 'Copier le lien', icon: <Copy className="h-4 w-4" aria-hidden="true" />, onSelect: () => void copy(url) },
                ] }]}
              />
            </div>
            <ul className="list-disc space-y-1 pl-5 text-[13px] text-[var(--oc-muted)]">
              <li>iPhone : « Ajouter à l’agenda », puis « S’abonner ».</li>
              <li>Android : « Google Agenda » depuis un navigateur, ou colle le lien dans Google Agenda → Autres agendas → À partir de l’URL.</li>
            </ul>
          </>
        )}
      </section>

      {url && (
        <section className={CARD}>
          <p className="text-[13px] text-[var(--oc-muted)]">
            Lien partagé par erreur ? Un nouveau lien remplace l’ancien, qui cesse de fonctionner.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={SECONDARY} disabled={busy} onClick={() => run(createFeed, 'Nouveau lien créé : réabonne ton agenda.')}>
              <RefreshCw className="h-3.5 w-3.5" /> Nouveau lien
            </button>
            <button type="button" className={SECONDARY} disabled={busy} onClick={() => run(deleteFeed, 'Lien supprimé.')}>
              <Trash2 className="h-3.5 w-3.5" /> Supprimer le lien
            </button>
          </div>
        </section>
      )}

      {notice && <p role="status" className="text-[13px] text-[var(--oc-accent)]">{notice}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
