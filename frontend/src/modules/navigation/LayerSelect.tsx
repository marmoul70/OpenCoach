/** Fond de carte et sentiers balisés, communs à l'éditeur et au choix d'un départ. */

import { MAP_LAYERS, type MapLayerKey } from '../../core/map/mapLayers'
import { showOnMap, useMapPreferences } from '../../core/map/mapPreferences'


const CONTROL = 'min-h-10 rounded-[10px] border px-2 text-[16px] font-semibold shadow-md sm:text-[14px]'

export function LayerSelect() {
  const { shown } = useMapPreferences()
  return (
    <div className="absolute right-2 top-2 z-[500] flex flex-col items-end gap-1.5">
      <label>
        <span className="sr-only">Fond de carte</span>
        <select value={shown.layer} onChange={event => showOnMap({ layer: event.target.value as MapLayerKey })} className={`${CONTROL} border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]`}>
          {MAP_LAYERS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </label>
      <button
        type="button"
        aria-pressed={shown.marked_trails}
        title="Afficher les GR et les circuits balisés"
        onClick={() => showOnMap({ marked_trails: !shown.marked_trails })}
        className={`${CONTROL} px-3 ${shown.marked_trails ? 'border-[var(--oc-accent)] bg-[var(--oc-accent)] text-white' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]'}`}
      >
        Balisage
      </button>
    </div>
  )
}
