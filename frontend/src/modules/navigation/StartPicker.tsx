/** Choisir un départ en touchant la carte : parking, entrée de sentier, point de rendez-vous. */

import { useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { HOME_LABEL } from '../../core/map/homeLabel'
import { useHomePlace } from '../../core/map/homePlace'
import { LayerSelect } from './LayerSelect'
import { PlaceSearch } from './PlaceSearch'
import type { Place, Position } from './routeApi'
import { RouteMap } from './RouteMap'


/** Assez près pour voir les parkings et les départs de sentier. */
const CLOSE_ZOOM = 15
const NOTHING: never[] = []
const ignore = () => {}


export function StartPicker({ start, home, onChoose }: {
  /** Départ déjà choisi, montré sur la carte. */
  start: Position | null
  /** Où ouvrir la carte sans départ choisi. */
  home: Position | null
  onChoose: (place: Place) => void
}) {
  const { toast } = useToast()
  const [anchors, setAnchors] = useState<Position[]>(start ? [start] : [])
  const [focus, setFocus] = useState(() => {
    const center = start ?? home
    return center ? { center, zoom: CLOSE_ZOOM } : null
  })
  const point = anchors[0]
  const house = useHomePlace()

  return (
    <div className="flex h-full min-h-[420px] flex-col gap-3">
      <PlaceSearch
        label="Aller à un lieu"
        onGo={place => setFocus({ center: place.position, zoom: CLOSE_ZOOM })}
        onError={message => toast({ type: 'error', title: 'Position introuvable', message })}
      />
      <div className="relative isolate min-h-0 flex-1 overflow-hidden rounded-[14px] border border-[var(--oc-border)]">
        <RouteMap
          anchors={anchors}
          legs={NOTHING}
          waypoints={NOTHING}
          selected={null}
          cursor={null}
          focus={focus}
          start={home}
          onAdd={position => setAnchors([position])}
          onMove={(_, position) => setAnchors([position])}
          onInsert={ignore}
          onSelect={ignore}
        />
        <LayerSelect />
      </div>
      <p className="text-[14px] leading-5 text-[var(--oc-text-secondary)]" role="status">
        {point ? 'Touche ailleurs ou glisse le point pour le déplacer.' : 'Touche la carte à l’endroit du départ : un parking, une entrée de sentier…'}
      </p>
      {house && (
        <button
          type="button"
          onClick={() => onChoose({ label: HOME_LABEL, position: [house.latitude, house.longitude] })}
          className="min-h-11 shrink-0 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-6 text-[14px] font-semibold text-[var(--oc-text)]"
        >
          Partir du domicile
        </button>
      )}
      <button
        type="button"
        disabled={!point}
        onClick={() => onChoose({ label: 'Point choisi sur la carte', position: point })}
        className="min-h-11 shrink-0 rounded-full bg-[var(--oc-accent-solid)] px-6 text-[14px] font-bold text-white disabled:opacity-50"
      >
        Partir d’ici
      </button>
    </div>
  )
}
