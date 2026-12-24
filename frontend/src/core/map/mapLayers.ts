/** Fonds de carte (libres, sans clé). */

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
    description: 'Sentiers en rouge et courbes de niveau, pour le trail.',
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
    description: 'Ombrage du relief et courbes de niveau.',
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    maxNativeZoom: 17,
    attribution: '© contributeurs OpenStreetMap, SRTM, OpenTopoMap (CC-BY-SA)',
  },
  {
    key: 'ign',
    label: 'Plan IGN',
    description: 'Plan officiel, clair, en France.',
    url: `${IGN}&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&FORMAT=image/png`,
    maxNativeZoom: 19,
    attribution: '© IGN – Géoplateforme',
  },
  {
    key: 'photo',
    label: 'Photo',
    description: 'Vue aérienne de l’IGN, en France.',
    url: `${IGN}&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&FORMAT=image/jpeg`,
    maxNativeZoom: 19,
    attribution: '© IGN – Géoplateforme',
  },
  {
    key: 'osm',
    label: 'OpenStreetMap',
    description: 'Rues et lieux, pour la course en ville.',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxNativeZoom: 19,
    attribution: '© contributeurs OpenStreetMap',
  },
] as const

/**
 * GR et circuits balisés, par-dessus le fond. Conditions (hiking.waymarkedtrails.org,
 * « Conditions légales ») : usage modéré, mention du site et d'OpenStreetMap,
 * CC-BY-SA 3.0, pas de téléchargement en masse.
 */
export const MARKED_TRAILS = {
  url: 'https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png',
  maxNativeZoom: 18,
  attribution: `${link('https://hiking.waymarkedtrails.org', '© Waymarked Trails')} (${link('https://creativecommons.org/licenses/by-sa/3.0/de/deed.fr', 'CC-BY-SA 3.0')}), ${link('https://www.openstreetmap.org/copyright', '© OpenStreetMap')}`,
} as const

/**
 * Traces GPS publiques envoyées à OpenStreetMap par ses contributeurs (bleu-violet).
 * Libres, mais clairsemées hors des chemins fréquentés ; usage modéré.
 */
export const OSM_TRACES = {
  url: 'https://gps.tile.openstreetmap.org/lines/{z}/{x}/{y}.png',
  maxNativeZoom: 18,
  attribution: `Traces GPS publiques ${link('https://www.openstreetmap.org/copyright', '© contributeurs OpenStreetMap')}`,
} as const

export type MapLayerKey = typeof MAP_LAYERS[number]['key']

/** Fond affiché tant que l'athlète n'en a pas choisi un autre dans ses réglages. */
export const DEFAULT_LAYER: MapLayerKey = 'trail'
