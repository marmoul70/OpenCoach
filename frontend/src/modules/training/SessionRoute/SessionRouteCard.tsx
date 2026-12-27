/**
 * Carte « Parcours » d'une séance de course dehors : le tracé associé, son
 * profil et ce qui partira dans COROS la veille ; sinon, de quoi en choisir un.
 */

import { ExternalLink, Map as MapIcon, Route, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { ActionMenu } from '../../../components/ui/ActionMenu'
import { useToast } from '../../../components/ui/ToastProvider'
import { useWatchLinks } from '../../../core/integrations/watchLinks'
import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { ElevationProfile } from '../../navigation/ElevationProfile'
import { openSavedRoute } from '../../navigation/navigationRoute'
import type { Position } from '../../navigation/routeApi'
import { measureTrack } from '../../navigation/routeGeometry'
import { RouteChooser } from './RouteChooser'
import { detachSessionRoute, fetchSessionRoute, SESSION_ROUTE_CHANGED, type SessionRoute } from './sessionRouteApi'
import { TrackMap } from './TrackMap'



export function SessionRouteCard({ sessionId, title, editable }: {
  sessionId: string
  title: string
  /** Séance encore à faire : le parcours peut être choisi, changé ou retiré. */
  editable: boolean
}) {
  const { toast } = useToast()
  const links = useWatchLinks()
  const [route, setRoute] = useState<SessionRoute | null | undefined>(undefined)
  const [choosing, setChoosing] = useState(false)
  const [hover, setHover] = useState<Position | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const load = () => {
      fetchSessionRoute(sessionId)
        .then(found => { if (active) setRoute(found) })
        .catch(() => { if (active) setRoute(null) })
    }
    load()
    const changed = (event: Event) => {
      if ((event as CustomEvent<string>).detail === sessionId) load()
    }
    window.addEventListener(SESSION_ROUTE_CHANGED, changed)
    return () => {
      active = false
      window.removeEventListener(SESSION_ROUTE_CHANGED, changed)
    }
  }, [sessionId])

  const profile = useMemo(() => (route ? measureTrack(route.track).profile : []), [route])

  if (route === undefined || (!route && !editable)) return null

  async function remove() {
    setBusy(true)
    try {
      await detachSessionRoute(sessionId)
      toast({ type: 'success', title: 'Parcours retiré', message: 'Il reste dans Navigation → Mes parcours.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Parcours non retiré', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={CARD} aria-label="Parcours de la séance">
      <div className="flex items-center justify-between gap-2">
        <h2 className={CARD_TITLE}>Parcours</h2>
        {route && (
          <ActionMenu
            compact
            ariaLabel="Options du parcours"
            groups={[{ items: [
              { key: 'open', label: 'Ouvrir dans Navigation', description: 'Pour le modifier ou le partager', icon: <ExternalLink className="h-4 w-4" aria-hidden="true" />, onSelect: () => openSavedRoute(route.route_id) },
              ...(editable ? [
                { key: 'change', label: 'Changer de parcours', icon: <MapIcon className="h-4 w-4" aria-hidden="true" />, onSelect: () => setChoosing(true), disabled: busy },
                { key: 'remove', label: 'Retirer de la séance', description: 'Il reste dans Mes parcours', icon: <X className="h-4 w-4" aria-hidden="true" />, onSelect: () => void remove(), disabled: busy },
              ] : []),
            ] }]}
          />
        )}
      </div>
      {route ? (
        <>
          <div className="mt-3 overflow-hidden rounded-[12px] border border-[var(--oc-border)]">
            <TrackMap track={route.track} hover={hover} />
          </div>
          <p className="mt-3 truncate text-[15px] font-bold text-[var(--oc-text)]">{route.name}</p>
          <p className="text-[14px] tabular-nums text-[var(--oc-text-secondary)]">
            {route.distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km
            {route.elevation_gain_m !== null && ` · ${Math.round(route.elevation_gain_m)} m D+`}
            {route.elevation_loss_m !== null && ` · ${Math.round(route.elevation_loss_m)} m D−`}
          </p>
          {profile.some(point => point.elevation !== null) && (
            <div className="mt-2">
              <ElevationProfile profile={profile} onHover={point => setHover(point?.position ?? null)} />
            </div>
          )}
          {editable && (
            <p className="mt-3 flex items-start gap-2 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
              <Route className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
              {!links?.coros
                ? 'Pour l’avoir sur ta montre, ouvre-le dans Navigation et récupère le fichier GPX.'
                : route.sent_to_coros
                  ? 'Déjà dans « Parcours » de l’application COROS : synchronise ta montre pour l’avoir.'
                  : 'Partira dans « Parcours » de l’application COROS la veille au soir, avec la séance.'}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">
            Associe un GPX pour voir le tracé ici : il partira sur ta montre la veille au soir, avec la séance.
          </p>
          <div className="mt-3">
            <button type="button" onClick={() => setChoosing(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white">
              <MapIcon className="h-4 w-4" aria-hidden="true" />Choisir un parcours
            </button>
          </div>
        </>
      )}
      {choosing && (
        <RouteChooser sessionId={sessionId} title={title} currentRouteId={route?.route_id ?? null} onClose={() => setChoosing(false)} />
      )}
    </section>
  )
}
