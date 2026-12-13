/** Choix du fond de carte, commun à l'éditeur et au choix d'un départ. */

import { MAP_LAYERS, type MapLayerKey } from './mapLayers'


export function LayerSelect({ layer, onChange }: { layer: MapLayerKey, onChange: (key: MapLayerKey) => void }) {
  return (
    <label className="absolute right-2 top-2 z-[500]">
      <span className="sr-only">Fond de carte</span>
      <select value={layer} onChange={event => onChange(event.target.value as MapLayerKey)} className="min-h-10 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-2 text-[16px] font-semibold text-[var(--oc-text)] shadow-md sm:text-[14px]">
        {MAP_LAYERS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
      </select>
    </label>
  )
}
