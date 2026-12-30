/**
 * Choix du parcours d'une séance : un parcours enregistré, un GPX importé
 * (rangé dans Navigation au passage), ou un nouveau dessiné ou proposé.
 */

import { ChevronRight, Plus, Sparkles, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { useWatchLinks } from '../../../core/integrations/watchLinks'
import { NEW_ROUTE, navigationPath, openRouteSuggestion } from '../../navigation/navigationRoute'
import { fetchRoutes, importGpx, saveRoute, type RouteSummary } from '../../navigation/routeApi'
import { RouteThumbnail } from '../../navigation/RouteThumbnail'
import { attachSessionRoute } from './sessionRouteApi'
import { LoadingLines } from '../../../components/feedback/Skeletons'
import { ErrorText } from '../../../components/ui/ErrorText'


const ACTION = 'inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-border-strong)] disabled:opacity-50'

export function RouteChooser({ sessionId, title, currentRouteId = null, onClose }: {
  sessionId: string
  title: string
  currentRouteId?: string | null
  onClose: () => void
}) {
  const { toast } = useToast()
  const links = useWatchLinks()
  const [routes, setRoutes] = useState<RouteSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let active = true
    fetchRoutes()
      .then(items => { if (active) setRoutes(items) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Parcours indisponibles.') })
    return () => { active = false }
  }, [])

  async function attach(routeId: string, name: string) {
    setBusy(true)
    try {
      await attachSessionRoute(sessionId, routeId)
      toast({
        type: 'success', title: 'Parcours associé',
        message: links?.coros ? `« ${name} » partira dans COROS la veille, avec la séance.` : `« ${name} » s’affiche sur la page de la séance.`,
      })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Association impossible.')
    } finally {
      setBusy(false)
    }
  }

  async function importFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      const saved = await saveRoute(null, await importGpx(file))
      await attach(saved.id, saved.name)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Import impossible.')
      setBusy(false)
    }
  }

  function draw() {
    window.history.pushState(null, '', `${navigationPath(NEW_ROUTE)}?for=${encodeURIComponent(sessionId)}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  return (
    <PagePanel eyebrow={title} title="Parcours de la séance" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[14px] leading-[1.55] text-[var(--oc-text-secondary)]">
          {links?.coros
            ? 'Il s’affiche sur la page de la séance et part dans « Parcours » de l’application COROS la veille au soir, avec la séance.'
            : 'Il s’affiche sur la page de la séance ; pour ta montre, récupère son fichier GPX dans Navigation.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className={ACTION}>
            <Upload className="h-4 w-4" aria-hidden="true" />Importer un GPX
          </button>
          <button type="button" disabled={busy} onClick={() => openRouteSuggestion(sessionId)} className={ACTION}>
            <Sparkles className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />Proposer une boucle
          </button>
          <button type="button" disabled={busy} onClick={draw} className={ACTION}>
            <Plus className="h-4 w-4" aria-hidden="true" />Dessiner
          </button>
          <input
            ref={input}
            type="file"
            aria-label="Fichier GPX"
            // iOS grise les .gpx si seule l'extension est donnée.
            accept=".gpx,application/gpx+xml,application/xml,text/xml,application/octet-stream"
            className="hidden"
            onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importFile(file)
            }}
          />
        </div>

        {error && <ErrorText>{error}</ErrorText>}

        <section aria-label="Mes parcours">
          <h3 className="mb-2 text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">Mes parcours</h3>
          {!routes && !error && <LoadingLines />}
          {routes?.length === 0 && (
            <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">
              Aucun parcours enregistré pour l’instant.
            </p>
          )}
          {routes && routes.length > 0 && (
            <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)]">
              {routes.map(route => {
                const current = route.id === currentRouteId
                return (
                  <li key={route.id} className="border-t border-[var(--oc-border)] first:border-t-0">
                    <button
                      type="button"
                      disabled={busy || current}
                      onClick={() => void attach(route.id, route.name)}
                      className="flex w-full items-center gap-3 p-3 text-left transition hover:bg-[var(--oc-surface-hover)] disabled:cursor-default"
                    >
                      <RouteThumbnail preview={route.preview} size="h-12 w-12" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{route.name}</span>
                        <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">
                          {route.distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km
                          {route.elevation_gain_m !== null && ` · ${Math.round(route.elevation_gain_m)} m D+`}
                        </span>
                      </span>
                      {current
                        ? <span className="shrink-0 rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">Associé</span>
                        : <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </PagePanel>
  )
}
