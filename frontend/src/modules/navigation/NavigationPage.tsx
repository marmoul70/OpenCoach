/** Page Navigation : mes parcours, et l'éditeur sur carte. */

import { ChevronRight, Mountain, Plus, Sparkles, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { ActionMenu } from '../../components/ui/ActionMenu'
import { useToast } from '../../components/ui/ToastProvider'
import { PageHeader } from '../../design-system/components/PageHeader'
import { ClimbFinder } from './climbs/ClimbFinder'
import { CLIMBS_ROUTE, isNavigationPath, NEW_ROUTE, navigationPath, SUGGEST_ROUTE, TOOL_ROUTES, parseNavigationPath } from './navigationRoute'
import { fetchGpx, fetchRoute, fetchRoutes, importGpx, type RouteDraft, type RouteSummary } from './routeApi'
import { fetchRaceCourseGpx, uploadRaceCourse } from '../races/raceCourseApi'
import { openRacePage } from '../races/raceRoute'
import { RouteEditor } from './RouteEditor'
import { RouteSuggestions } from './RouteSuggestions'
import { RouteThumbnail } from './RouteThumbnail'
import { attachSessionRoute } from '../training/SessionRoute/sessionRouteApi'
import { openSessionPage } from '../training/sessionRoute'
import { ErrorText } from '../../components/ui/ErrorText'
import { SkeletonBlocks, SkeletonCard, SkeletonTiles } from '../../components/feedback/Skeletons'
import { useRemembered } from '../../core/cache/remembered'


interface Opened {
  /** Clé de l'éditeur : stable quand un nouveau parcours reçoit son identifiant. */
  key: string
  id: string | null
  draft: RouteDraft | null
  /** Boucle proposée : le retour ramène aux propositions. */
  suggested?: boolean
  /** Ouvert depuis « Trouver une pente ». */
  climbs?: boolean
  /** Ouvert depuis une séance : le parcours s'y associe au premier enregistrement. */
  forSession?: string | null
  /** Ouvert depuis le parcours d'une course : chaque enregistrement met la course à jour. */
  forRace?: string | null
}

const sessionParam = () => new URLSearchParams(window.location.search).get('for')
const raceParam = () => new URLSearchParams(window.location.search).get('race')

const currentId = () => parseNavigationPath(window.location.pathname)


export function NavigationPage() {
  const { toast } = useToast()
  const [routeId, setRouteId] = useState<string | null>(currentId)
  const [opened, setOpened] = useState<Opened | null>(null)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef<(() => void) | null>(null)
  const shown = useRef(routeId)
  shown.current = routeId

  useEffect(() => {
    const follow = () => {
      const next = currentId()
      // Geste retour avec un tracé non enregistré : on reste et on demande.
      if (next !== shown.current && guard.current && isNavigationPath(window.location.pathname)) {
        window.history.pushState(null, '', navigationPath(shown.current))
        guard.current()
        return
      }
      setRouteId(next)
    }
    window.addEventListener('popstate', follow)
    return () => window.removeEventListener('popstate', follow)
  }, [])

  function go(id: string | null, replace = false) {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', navigationPath(id))
    setRouteId(id)
    window.scrollTo({ top: 0 })
  }

  const openedId = opened ? opened.id ?? NEW_ROUTE : null
  useEffect(() => {
    if (!routeId) {
      setOpened(null)
      return
    }
    if (openedId === routeId) return
    setError(null)
    if (TOOL_ROUTES.has(routeId)) {
      setOpened(null)
      return
    }
    let active = true
    const race = routeId === NEW_ROUTE ? raceParam() : null
    if (race) {
      // Trace de la course (et ses repères) ouverte comme un GPX importé.
      fetchRaceCourseGpx(race)
        .then(importGpx)
        .then(draft => { if (active) setOpened({ key: `race-${race}`, id: null, draft, forRace: race }) })
        .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Parcours de la course introuvable.') })
      return () => { active = false }
    }
    if (routeId === NEW_ROUTE) {
      setOpened({ key: NEW_ROUTE, id: null, draft: null, forSession: sessionParam() })
      return
    }
    setOpened(null)
    fetchRoute(routeId)
      .then(route => { if (active) setOpened({ key: route.id, id: route.id, draft: route }) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Parcours introuvable.') })
    return () => { active = false }
  }, [routeId, openedId])

  async function attachToSession(sessionId: string, routeId: string) {
    try {
      await attachSessionRoute(sessionId, routeId)
      toast({
        type: 'success',
        title: 'Parcours associé à ta séance',
        message: 'Il partira dans COROS la veille au soir, avec la séance.',
        actionLabel: 'Voir la séance',
        onAction: () => openSessionPage(sessionId),
      })
    } catch (reason) {
      toast({ type: 'error', title: 'Parcours non associé', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  async function updateRace(raceId: string, routeId: string) {
    try {
      const { blob, fileName } = await fetchGpx(routeId)
      await uploadRaceCourse(raceId, new File([blob], fileName, { type: blob.type || 'application/gpx+xml' }))
      toast({
        type: 'success',
        title: 'Parcours de la course mis à jour',
        message: 'Renvoie-le sur ta montre depuis la page de la course pour avoir les repères.',
        actionLabel: 'Voir la course',
        onAction: () => openRacePage(raceId),
      })
    } catch (reason) {
      toast({ type: 'error', title: 'Course non mise à jour', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  async function openFile(file: File) {
    try {
      const draft = await importGpx(file)
      setOpened({ key: `import-${Date.now()}`, id: null, draft })
      go(NEW_ROUTE)
    } catch (reason) {
      toast({ type: 'error', title: 'Import impossible', message: reason instanceof Error ? reason.message : undefined })
    }
  }

  return (
    <main className="oc-app-shell min-h-screen">
      <div className={`oc-page-shell space-y-3 lg:space-y-5 ${routeId && !TOOL_ROUTES.has(routeId) ? 'max-w-[1500px]' : ''}`}>
        {!routeId && <RouteList onOpen={go} onFile={openFile} />}
        {routeId === SUGGEST_ROUTE && (
          <RouteSuggestions
            onBack={() => go(null)}
            onChoose={draft => {
              setOpened({ key: `suggest-${Date.now()}`, id: null, draft, suggested: true, forSession: sessionParam() })
              go(NEW_ROUTE)
            }}
          />
        )}
        {routeId === CLIMBS_ROUTE && (
          <ClimbFinder
            onBack={() => go(null)}
            onChoose={draft => {
              setOpened({ key: `climbs-${Date.now()}`, id: null, draft, climbs: true, forSession: sessionParam() })
              go(NEW_ROUTE)
            }}
          />
        )}
        {routeId && !TOOL_ROUTES.has(routeId) && !opened && !error && (
          <SkeletonBlocks label="Ouverture du parcours">
            <SkeletonCard lines={0} className="h-[420px]" />
            <SkeletonCard lines={2} />
          </SkeletonBlocks>
        )}
        {routeId && error && (
          <div className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">
            <p>{error}</p>
            <button type="button" onClick={() => go(null)} className="mt-3 font-semibold text-[var(--oc-accent)]">Mes parcours</button>
          </div>
        )}
        {routeId && opened && (
          <RouteEditor
            key={opened.key}
            routeId={opened.id}
            initial={opened.draft}
            guard={guard}
            backLabel={opened.forRace ? 'La course' : opened.suggested ? 'Propositions' : opened.climbs ? 'Pentes' : 'Mes parcours'}
            onSaved={route => {
              if (opened.forRace) void updateRace(opened.forRace, route.id)
              if (opened.id === route.id) return
              setOpened({ ...opened, id: route.id, forSession: null })
              go(route.id, true)
              if (opened.forSession) void attachToSession(opened.forSession, route.id)
            }}
            onClose={() => (opened.forRace ? openRacePage(opened.forRace) : go(opened.suggested ? SUGGEST_ROUTE : opened.climbs ? CLIMBS_ROUTE : null))}
          />
        )}
      </div>
    </main>
  )
}


function RouteList({ onOpen, onFile }: { onOpen: (id: string) => void, onFile: (file: File) => Promise<void> }) {
  const [routes, setRoutes] = useRemembered<RouteSummary[] | null>('routes', null)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const input = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let active = true
    fetchRoutes()
      .then(items => { if (active) setRoutes(items) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Parcours indisponibles.') })
    return () => { active = false }
  }, [setRoutes])

  return (
    <>
      <PageHeader eyebrow="Carte et parcours" title="Navigation" description="Dessine un parcours sur la carte ou modifie un GPX, puis exporte-le pour ta montre." />
      <section aria-label="Nouveau parcours" className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6">
        <NightWatermark motif="route" />
        <h2 className="text-[17px] font-bold text-white">Nouveau parcours</h2>
        <p className="mt-1 max-w-[46ch] text-[14px] leading-[1.6] text-[var(--oc-night-text-3)]">Pose des points sur la carte, ou laisse le coach proposer une boucle selon ta séance.</p>
        {/* Téléphone : un seul bouton qui ouvre les trois façons de commencer ; PC : les trois boutons. */}
        <div className="mt-4 flex flex-wrap gap-2">
          <div className="lg:hidden">
            <ActionMenu
              primary
              night
              label={importing ? 'Lecture…' : 'Nouveau parcours'}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              groups={[{ items: [
                { key: 'draw', label: 'Dessiner', description: 'Pose des points sur la carte', icon: <Plus className="h-4 w-4" aria-hidden="true" />, onSelect: () => onOpen(NEW_ROUTE) },
                { key: 'suggest', label: 'Proposer une boucle', description: 'Le coach cherche une boucle selon ta séance', icon: <Sparkles className="h-4 w-4" aria-hidden="true" />, onSelect: () => onOpen(SUGGEST_ROUTE) },
                { key: 'climbs', label: 'Trouver une pente', description: 'Les côtes autour de toi, selon leur pente', icon: <Mountain className="h-4 w-4" aria-hidden="true" />, onSelect: () => onOpen(CLIMBS_ROUTE) },
                { key: 'gpx', label: 'Ouvrir un GPX', description: 'Un fichier de ton téléphone', icon: <Upload className="h-4 w-4" aria-hidden="true" />, onSelect: () => input.current?.click(), disabled: importing },
              ] }]}
            />
          </div>
          <div className="hidden flex-wrap gap-2 lg:flex">
            <button type="button" onClick={() => onOpen(NEW_ROUTE)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-bold text-[var(--oc-nav-bg)] hover:bg-[var(--oc-night-text-2)]">
              <Plus className="h-4 w-4" aria-hidden="true" />Dessiner
            </button>
            <button type="button" onClick={() => onOpen(SUGGEST_ROUTE)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-[14px] font-semibold text-white hover:bg-white/15">
              <Sparkles className="h-4 w-4 text-[var(--oc-night-accent)]" aria-hidden="true" />Proposer une boucle
            </button>
            <button type="button" onClick={() => onOpen(CLIMBS_ROUTE)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-[14px] font-semibold text-white hover:bg-white/15">
              <Mountain className="h-4 w-4 text-[var(--oc-night-accent)]" aria-hidden="true" />Trouver une pente
            </button>
            <button type="button" disabled={importing} onClick={() => input.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-[14px] font-semibold text-white hover:bg-white/15 disabled:opacity-50">
              <Upload className="h-4 w-4" aria-hidden="true" />{importing ? 'Lecture…' : 'Ouvrir un GPX'}
            </button>
          </div>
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
              if (!file) return
              setImporting(true)
              void onFile(file).finally(() => setImporting(false))
            }}
          />
        </div>
      </section>

      <h2 className="pt-2 text-[17px] font-bold text-[var(--oc-text)]">Mes parcours</h2>
      {error && <ErrorText>{error}</ErrorText>}
      {!routes && !error && <SkeletonTiles count={3} className="grid-cols-[minmax(0,1fr)] sm:grid-cols-2 lg:grid-cols-3" tile="h-20" />}
      {routes?.length === 0 && <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">Aucun parcours pour l’instant.</p>}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {routes?.map(route => (
          <li key={route.id}>
            <button type="button" onClick={() => onOpen(route.id)} className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-3 text-left transition hover:border-[var(--oc-border-strong)]">
              <RouteThumbnail preview={route.preview} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-[var(--oc-text)]">{route.name}</span>
                <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">
                  {route.distance_km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km
                  {route.elevation_gain_m !== null && ` · ${Math.round(route.elevation_gain_m)} m D+`}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
