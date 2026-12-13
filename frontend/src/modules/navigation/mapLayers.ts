/** Fonds de carte de la page Navigation (libres, sans clé). */

const IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal'
  + '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'

export const MAP_LAYERS = [
  {
    key: 'relief',
    label: 'Relief',
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    maxNativeZoom: 17,
    attribution: '© contributeurs OpenStreetMap, SRTM, OpenTopoMap (CC-BY-SA)',
  },
  {
    key: 'ign',
    label: 'Plan IGN',
    url: `${IGN}&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&FORMAT=image/png`,
    maxNativeZoom: 19,
    attribution: '© IGN – Géoplateforme',
  },
  {
    key: 'photo',
    label: 'Photo',
    url: `${IGN}&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&FORMAT=image/jpeg`,
    maxNativeZoom: 19,
    attribution: '© IGN – Géoplateforme',
  },
  {
    key: 'osm',
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxNativeZoom: 19,
    attribution: '© contributeurs OpenStreetMap',
  },
] as const

export type MapLayerKey = typeof MAP_LAYERS[number]['key']
