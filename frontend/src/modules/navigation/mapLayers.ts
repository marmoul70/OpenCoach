/** Fonds de carte de la page Navigation (libres, sans clé). */

const IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal'
  + '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'

const link = (href: string, label: string) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`

export const MAP_LAYERS = [
  {
    // Sentiers en rouge, chemins, courbes de niveau, sources et refuges.
    // Règles : https://openmaps.fr/tile-usage-policy.html (non commercial,
    // 500 000 tuiles par mois, mention avec lien de don obligatoire, pas de
    // téléchargement en masse).
    key: 'trail',
    label: 'Sentiers',
    url: 'https://tile.openmaps.fr/openhikingmap/{z}/{x}/{y}.png',
    maxNativeZoom: 18,
    attribution: [
      link('https://wiki.openstreetmap.org/wiki/OpenHikingMap', '© OpenHikingMap'),
      link('https://openmaps.fr/donate', '❤️ Donation'),
      link('https://www.openstreetmap.org/copyright', '© OpenStreetMap'),
    ].join(' '),
  },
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

/** Fond affiché tant que l'athlète n'en a pas choisi un autre. */
export const DEFAULT_LAYER: MapLayerKey = 'trail'
