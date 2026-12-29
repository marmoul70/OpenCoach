/** Éditeur d'un parcours : carte, outils, profil, enregistrement et GPX. */

import { ArrowLeft, Download, Flag, House, Redo2, Share2, Trash2, Undo2, Watch } from 'lucide-react'
import { useEffect, useState, type ReactNode, type RefObject } from 'react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ActionMenu } from '../../components/ui/ActionMenu'
import { useSendRouteToCoros } from '../../components/ui/useSendRouteToCoros'
import { useToast } from '../../components/ui/ToastProvider'
import { shareFile } from '../../core/files/shareFile'
import { sendPlannedRouteToCoros } from '../../core/integrations/corosRoutes'
import { useHomePlace } from '../../core/map/homePlace'
import { useAthleteProfile } from '../../core/profile'
import { uploadRaceCourse } from '../races/raceCourseApi'
import { useRaces } from '../races/raceStore'
import { ElevationProfile } from './ElevationProfile'
import { LayerSelect } from './LayerSelect'
import { PlaceSearch } from './PlaceSearch'
import { deleteRoute, fetchGpx, saveRoute, type Position, type RouteDraft, type RouteWaypoint, type SavedRoute } from './routeApi'
import { RouteMap } from './RouteMap'
import { joinLegs } from './routeGeometry'
import { RouteSharePanel } from './share/RouteSharePanel'
import { useRouteEditor } from './useRouteEditor'
import { WaypointPanel } from './waypoints/WaypointPanel'
import { nextWaypointName, snapToTrack } from './waypoints/waypointRules'


const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4'
const TOOL = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] disabled:cursor-not-allowed disabled:opacity-40'

const number = (value: number, digits = 0) => value.toLocaleString('fr-FR', { maximumFractionDigits: digits })


export function RouteEditor({ routeId, initial, onSaved, onClose, guard, backLabel = 'Mes parcours' }: {
  routeId: string | null
  initial: RouteDraft | null
  onSaved: (route: SavedRoute) => void
  onClose: () => void
  /** Rempli tant qu'il reste des modifications : retient un retour en arrière. */
  guard: RefObject<(() => void) | null>
  backLabel?: string
}) {
  const { toast } = useToast()
  const { location } = useAthleteProfile()
  const { races } = useRaces()
  const editor = useRouteEditor(initial)
  const [name, setName] = useState(initial?.name ?? '')
  const [selected, setSelected] = useState<number | null>(null)
  const [cursor, setCursor] = useState<Position | null>(null)
  const [focus, setFocus] = useState<{ center: Position, zoom: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState<'leave' | 'delete' | null>(null)
  const [raceId, setRaceId] = useState('')
  const [sharing, setSharing] = useState<string | null>(null)
  const [waypoints, setWaypoints] = useState<RouteWaypoint[]>(() => initial?.waypoints ?? [])
  const [placing, setPlacing] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  // Dernier état enregistré ; un GPX importé n'est pas encore enregistré.
  const [saved, setSaved] = useState(() => (routeId ? { state: editor.present, name, waypoints } : null))

  const count = editor.anchors.length
  const dirty = saved
    ? saved.state !== editor.present || saved.name !== name || saved.waypoints !== waypoints
    : count > 0
  const homePlace = useHomePlace()
  const coros = useSendRouteToCoros(async () => sendPlannedRouteToCoros(await persist()))
  const house: Position | null = homePlace ? [homePlace.latitude, homePlace.longitude] : null
  const home: Position | null = house ?? (location.latitude != null && location.longitude != null ? [location.latitude, location.longitude] : null)
  // Nouveau parcours sans point : la carte s'ouvre sur la maison dès qu'elle est connue.
  const noAnchor = editor.anchors.length === 0
  useEffect(() => {
    if (homePlace && noAnchor) setFocus(current => current ?? { center: [homePlace.latitude, homePlace.longitude], zoom: 14 })
  }, [homePlace, noAnchor])
  const upcoming = races.filter(race => race.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))

  useEffect(() => {
    if (!dirty) return
    guard.current = () => setAsking('leave')
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => {
      guard.current = null
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty, guard])

  function fail(title: string, reason: unknown) {
    toast({ type: 'error', title, message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
  }

  /** Enregistre si besoin et rend l'identifiant du parcours. */
  async function persist(): Promise<string> {
    if (routeId && !dirty) return routeId
    if (!editor.content) throw new Error('Pose au moins deux points sur la carte.')
    const state = editor.present
    const label = name.trim() || `Parcours de ${number(editor.stats.distanceKm, 1)} km`
    const route = await saveRoute(routeId, { name: label, waypoints, ...editor.content })
    setName(route.name)
    setSaved({ state, name: route.name, waypoints })
    onSaved(route)
    return route.id
  }

  async function run(title: string, action: () => Promise<void>) {
    setSaving(true)
    try {
      await action()
    } catch (reason) {
      fail(title, reason)
    } finally {
      setSaving(false)
    }
  }

  const save = () => run('Parcours non enregistré', async () => {
    await persist()
    toast({ type: 'success', title: 'Parcours enregistré' })
  })

  const share = () => run('Partage impossible', async () => {
    setSharing(await persist())
  })

  const download = () => run('Export impossible', async () => {
    const { blob, fileName } = await fetchGpx(await persist())
    await shareFile(blob, fileName, name || 'Parcours')
  })

  const assignToRace = () => run('Parcours non associé', async () => {
    const race = upcoming.find(item => item.id === raceId)
    if (!race) return
    const { blob, fileName } = await fetchGpx(await persist())
    await uploadRaceCourse(race.id, new File([blob], fileName, { type: blob.type }))
    toast({ type: 'success', title: 'Parcours de la course mis à jour', message: race.name })
  })

  const remove = () => run('Suppression impossible', async () => {
    if (routeId) await deleteRoute(routeId)
    onClose()
  })

  const { stats } = editor
  const stat = (label: string, value: string) => (
    <div>
      <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
      <dd className="text-[20px] font-extrabold tabular-nums tracking-[-0.02em] text-[var(--oc-text)]">{value}</dd>
    </div>
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => (dirty ? setAsking('leave') : onClose())} className="oc-tap inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--oc-text)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />{backLabel}
        </button>
        <button type="button" onClick={() => void save()} disabled={saving || !editor.ready || !dirty} className="min-h-10 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white disabled:opacity-40">
          {saving ? 'Un instant…' : dirty || count === 0 ? 'Enregistrer' : 'Enregistré'}
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-2">
          <PlaceSearch
            onGo={place => setFocus({ center: place.position, zoom: 15 })}
            onError={message => toast({ type: 'error', title: 'Position introuvable', message })}
          />
          <div className="relative isolate h-[56dvh] min-h-[320px] overflow-hidden rounded-[14px] border border-[var(--oc-border)] lg:h-[calc(100dvh-190px)]">
            <RouteMap
              anchors={editor.anchors}
              legs={editor.drawn}
              waypoints={waypoints}
              selected={selected}
              cursor={cursor}
              focus={focus}
              start={home}
              onAdd={editor.add}
              onInsert={(leg, position) => {
                editor.insert(leg, position)
                setSelected(leg + 1)
              }}
              onMove={(index, position) => {
                editor.move(index, position)
                setSelected(null)
              }}
              onSelect={setSelected}
              placing={placing}
              onAddWaypoint={position => {
                const track = editor.drawn.flatMap(leg => leg.points)
                const [latitude, longitude] = snapToTrack(position, track)
                const next = [...waypoints, { name: nextWaypointName(waypoints), latitude, longitude }]
                setWaypoints(next)
                setPlacing(false)
                setEditing(next.length - 1)
              }}
              onPickWaypoint={index => { setPlacing(false); setEditing(index) }}
            />
            <div className="absolute left-2 top-2 z-[500] flex gap-1.5">
              <button type="button" className={`${TOOL} shadow-md`} aria-label="Annuler" title="Annuler" disabled={!editor.canUndo} onClick={() => { setSelected(null); editor.undo() }}><Undo2 className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className={`${TOOL} shadow-md`} aria-label="Rétablir" title="Rétablir" disabled={!editor.canRedo} onClick={() => { setSelected(null); editor.redo() }}><Redo2 className="h-4 w-4" aria-hidden="true" /></button>
              {house && (
                <button
                  type="button"
                  className={`${TOOL} shadow-md`}
                  aria-label={editor.anchors.length ? 'Ajouter un point au domicile' : 'Partir du domicile'}
                  title={editor.anchors.length ? 'Ajouter un point au domicile' : 'Partir du domicile'}
                  onClick={() => {
                    setSelected(null)
                    if (!editor.anchors.length) setFocus({ center: house, zoom: 15 })
                    editor.add(house)
                  }}
                >
                  <House className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className={`${TOOL} shadow-md ${placing ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : ''}`}
                aria-label="Poser un repère"
                aria-pressed={placing}
                title="Poser un repère"
                disabled={count < 2}
                onClick={() => { setSelected(null); setPlacing(value => !value) }}
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {placing && (
              <p role="status" className="absolute bottom-11 left-2 right-14 z-[500] rounded-[12px] bg-[var(--oc-surface)] p-2 px-3 text-[14px] text-[var(--oc-text)] shadow-lg sm:right-auto sm:w-[340px]">
                Touche le tracé à l’endroit du repère : ta montre te préviendra à son approche.
              </p>
            )}
            <LayerSelect />
            {selected !== null && selected < count && (
              <div className="absolute bottom-11 left-2 right-14 z-[500] flex items-center justify-between gap-2 rounded-[12px] bg-[var(--oc-surface)] p-2 pl-3 text-[14px] text-[var(--oc-text)] shadow-lg sm:right-auto sm:w-[340px]">
                <span>{selected === 0 ? 'Départ' : selected === count - 1 ? 'Arrivée' : `Point ${selected + 1}`} : glisse-le pour le déplacer</span>
                <button type="button" className={TOOL} onClick={() => { editor.remove(selected); setSelected(null) }}>Supprimer</button>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          <section className={CARD} aria-label="Parcours">
            <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
              Nom
              <input value={name} maxLength={120} onChange={event => setName(event.target.value)} placeholder="Boucle du dimanche" className="mt-1 block min-h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] font-medium text-[var(--oc-text)]" />
            </label>
            <dl className="mt-4 grid grid-cols-3 gap-2" aria-busy={editor.computing}>
              {stat('Distance', `${number(stats.distanceKm, 1)} km`)}
              {stat('D+', stats.gain === null ? '–' : `${number(stats.gain)} m`)}
              {stat('D−', stats.loss === null ? '–' : `${number(stats.loss)} m`)}
            </dl>
            {editor.problem && (
              <div role="alert" className="mt-3 rounded-[12px] border border-[var(--oc-warning)] p-3 text-[14px] text-[var(--oc-text)]">
                <p>{editor.problem}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className={TOOL} onClick={editor.straighten}>Relier en ligne droite</button>
                  <button type="button" className={TOOL} onClick={editor.retry}>Réessayer</button>
                </div>
              </div>
            )}
            {count < 2
              ? <p className="mt-3 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{count === 0 ? 'Touche la carte pour poser le départ, puis les points suivants : le tracé suit les chemins.' : 'Pose le point suivant : le tracé suivra les chemins.'}</p>
              : <div className="mt-4"><ElevationProfile profile={stats.profile} onHover={point => setCursor(point?.position ?? null)} /></div>}
          </section>

          <section className={CARD} aria-label="Outils de tracé">
            <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Tracé</h2>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1" role="group" aria-label="Façon de relier les points">
              <ModeButton active={editor.mode === 'trail'} onClick={() => editor.setMode('trail')}>Chemins</ModeButton>
              <ModeButton active={editor.mode === 'road'} onClick={() => editor.setMode('road')}>Route</ModeButton>
              <ModeButton active={editor.mode === 'straight'} onClick={() => editor.setMode('straight')}>Tout droit</ModeButton>
            </div>
            <p className="mt-2 text-[13px] leading-5 text-[var(--oc-muted)]">Touche le tracé pour y ajouter un point, glisse un point pour le déplacer, touche-le pour le supprimer.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className={TOOL} disabled={count < 2 || editor.closed} onClick={editor.closeLoop}>Fermer la boucle</button>
              <button type="button" className={TOOL} disabled={!editor.ready} onClick={editor.thereAndBack}>Aller-retour</button>
              <button type="button" className={TOOL} disabled={!editor.ready} onClick={editor.reverse}>Inverser le sens</button>
              <button type="button" className={TOOL} disabled={count === 0} onClick={() => { setSelected(null); setPlacing(false); setWaypoints([]); editor.clear() }}>Tout effacer</button>
            </div>
          </section>

          <section className={CARD} aria-label="Repères">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Repères</h2>
              <button type="button" className={TOOL} disabled={count < 2} aria-pressed={placing} onClick={() => { setSelected(null); setPlacing(value => !value) }}>
                <Flag className="h-4 w-4" aria-hidden="true" />{placing ? 'Touche le tracé' : 'Poser un repère'}
              </button>
            </div>
            {waypoints.length === 0
              ? <p className="mt-2 text-[13px] leading-5 text-[var(--oc-muted)]">Un repère (début de côte, ravito, demi-tour…) devient un point de passage sur ta montre COROS : elle te prévient à son approche.</p>
              : (
                <ul className="mt-2 divide-y divide-[var(--oc-border)]">
                  {waypoints.map((waypoint, index) => (
                    <li key={`${waypoint.latitude},${waypoint.longitude},${index}`}>
                      <button type="button" onClick={() => setEditing(index)} className="flex min-h-11 w-full items-center gap-2 text-left text-[14px] font-semibold text-[var(--oc-text)]">
                        <span className="h-3 w-3 shrink-0 rounded-full bg-[#f07b2b]" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{waypoint.name}</span>
                        <span className="text-[13px] font-normal text-[var(--oc-muted)]">Modifier</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </section>

          <section className={CARD} aria-label="Utiliser le parcours">
            <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Utiliser</h2>
            <div className="mt-3 flex gap-2">
              <button type="button" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-3 text-[14px] font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 enabled:active:scale-[0.96]" disabled={saving || !editor.ready} onClick={() => void share()}>
                <Share2 className="h-4 w-4" aria-hidden="true" />Partager le parcours
              </button>
              <ActionMenu
                ariaLabel="Autres actions du parcours"
                groups={[
                  { items: [
                    { key: 'gpx', label: 'Exporter le GPX', description: 'Le fichier, pour une autre appli ou une montre', icon: <Download className="h-4 w-4" aria-hidden="true" />, onSelect: () => void download(), disabled: saving || !editor.ready },
                    ...(coros.connected ? [{ key: 'coros', label: coros.sending ? 'Envoi…' : 'Envoyer sur ta montre', description: 'Dans « Parcours » de l’application COROS', icon: <Watch className="h-4 w-4" aria-hidden="true" />, onSelect: () => void coros.run(), disabled: saving || !editor.ready || coros.sending }] : []),
                  ] },
                  ...(routeId ? [{ items: [{ key: 'delete', label: 'Supprimer le parcours', icon: <Trash2 className="h-4 w-4 text-[var(--oc-danger)]" aria-hidden="true" />, onSelect: () => setAsking('delete'), disabled: saving }] }] : []),
                ]}
              />
            </div>
            {upcoming.length > 0 && (
              <div className="mt-3">
                <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
                  Parcours d’une course
                  <select value={raceId} onChange={event => setRaceId(event.target.value)} className="mt-1 block min-h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-2 text-[16px] font-medium text-[var(--oc-text)]">
                    <option value="">Choisir une course</option>
                    {upcoming.map(race => <option key={race.id} value={race.id}>{race.name}</option>)}
                  </select>
                </label>
                {raceId && (
                  <button type="button" className={`${TOOL} mt-2 w-full`} disabled={saving || !editor.ready} onClick={() => void assignToRace()}>Remplacer le GPX de cette course</button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog open={asking === 'leave'} title="Quitter sans enregistrer ?" confirmLabel="Quitter" tone="danger" onConfirm={onClose} onCancel={() => setAsking(null)}>
        Tes dernières modifications seront perdues.
      </ConfirmDialog>
      <ConfirmDialog open={asking === 'delete'} title="Supprimer ce parcours ?" confirmLabel="Supprimer" tone="danger" busy={saving} onConfirm={() => void remove()} onCancel={() => setAsking(null)}>
        Cette suppression est définitive. Une course qui utilise ce parcours garde son GPX.
      </ConfirmDialog>
      {editing !== null && waypoints[editing] && (
        <WaypointPanel
          key={editing}
          waypoint={waypoints[editing]}
          onSave={label => {
            setWaypoints(current => current.map((item, index) => (index === editing ? { ...item, name: label } : item)))
            setEditing(null)
          }}
          onDelete={() => {
            setWaypoints(current => current.filter((_, index) => index !== editing))
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {sharing && (
        <RouteSharePanel
          routeId={sharing}
          name={name}
          track={joinLegs(editor.drawn.map(leg => leg.points))}
          stats={editor.stats}
          onClose={() => setSharing(null)}
        />
      )}
    </div>
  )
}


function ModeButton({ active, onClick, children }: { active: boolean, onClick: () => void, children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`min-h-10 rounded-[9px] text-[14px] font-semibold ${active ? 'bg-[var(--oc-accent-solid)] text-white' : 'text-[var(--oc-text-secondary)]'}`}>
      {children}
    </button>
  )
}
