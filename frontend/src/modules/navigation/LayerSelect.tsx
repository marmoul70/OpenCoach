/** Fond de carte et calques (balisage, cartes de chaleur), communs à l'éditeur et au choix d'un départ. */

import { Check, Layers, Square } from 'lucide-react'

import { ActionMenu } from '../../components/ui/ActionMenu'
import { MAP_LAYERS, type MapLayerKey } from '../../core/map/mapLayers'
import { showOnMap, useMapPreferences, type MapPreferences } from '../../core/map/mapPreferences'


const CONTROL = 'min-h-10 rounded-[10px] border px-2 text-[16px] font-semibold shadow-md sm:text-[14px]'

type Overlay = 'marked_trails' | 'heatmap' | 'osm_traces'

const OVERLAYS: { key: Overlay, label: string, description: string }[] = [
  { key: 'heatmap', label: 'Mes passages', description: 'Toutes tes sorties, en orange : plus tu passes, plus ça brille.' },
  { key: 'osm_traces', label: 'Traces OSM', description: 'Traces GPS publiques d’OpenStreetMap, en bleu-violet.' },
  { key: 'marked_trails', label: 'Balisage', description: 'GR et circuits balisés.' },
]

export function LayerSelect() {
  const { shown } = useMapPreferences()
  const active = OVERLAYS.filter(item => shown[item.key]).length
  return (
    <>
      <div className="absolute right-2 top-2 z-[500] flex flex-col items-end gap-1.5">
        <label>
          <span className="sr-only">Fond de carte</span>
          <select value={shown.layer} onChange={event => showOnMap({ layer: event.target.value as MapLayerKey })} className={`${CONTROL} border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]`}>
            {MAP_LAYERS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <div className="rounded-[12px] shadow-md">
          <ActionMenu
            label={active ? `Calques · ${active}` : 'Calques'}
            ariaLabel="Calques de la carte"
            compact={false}
            icon={<Layers className="h-4 w-4" aria-hidden="true" />}
            groups={[{
              label: 'Afficher sur la carte',
              items: OVERLAYS.map(item => ({
                key: item.key,
                label: `${shown[item.key] ? 'Masquer' : 'Afficher'} : ${item.label}`,
                description: item.description,
                icon: shown[item.key]
                  ? <Check className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
                  : <Square className="h-4 w-4" aria-hidden="true" />,
                onSelect: () => showOnMap({ [item.key]: !shown[item.key] } as Partial<MapPreferences>),
              })),
            }]}
          />
        </div>
      </div>
      <HeatLegend heatmap={shown.heatmap} osm={shown.osm_traces} />
    </>
  )
}

/** Couleurs des deux cartes de chaleur, pour ne pas les confondre. */
export function HeatLegend({ heatmap, osm }: { heatmap: boolean, osm: boolean }) {
  if (!heatmap && !osm) return null
  return (
    <div className="pointer-events-none absolute left-2 top-14 z-[500] flex flex-col gap-1 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)]/95 px-2.5 py-1.5 text-[13px] font-semibold text-[var(--oc-text)] shadow-md">
      {heatmap && <span className="flex items-center gap-2"><span aria-hidden="true" className="h-1 w-5 rounded-full bg-[rgb(255,92,20)]" />Mes passages</span>}
      {osm && <span className="flex items-center gap-2"><span aria-hidden="true" className="h-1 w-5 rounded-full bg-[#5a3fd6]" />Traces OSM</span>}
    </div>
  )
}
